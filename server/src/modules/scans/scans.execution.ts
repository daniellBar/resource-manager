import { runDatabaseOperation } from "../../infrastructure/database/database-errors";
import { prisma } from "../../infrastructure/database/prisma";
import { assertScanTransition, InvalidScanTransitionError } from "./scans.lifecycle";
import { toScanUpdate } from "./scans.mappers";
import type { ClaimedScanUpdate, ScanUpdate } from "./scans.types";

interface ClaimedScanRow {
  id: string;
  resourceId: string;
  startedAt: Date;
  openIssues: number;
  lastScannedAt: Date | null;
  scanRevision: number;
}

interface FailedScanRow {
  scanId: string;
  resourceId: string;
  completedAt: Date;
  openIssues: number;
  lastScannedAt: Date | null;
  scanRevision: number;
}

export const claimPendingScans = async (limit: number): Promise<ClaimedScanUpdate[]> => {
  if (limit <= 0) {
    return [];
  }

  assertScanTransition("PENDING", "IN_PROGRESS");

  return runDatabaseOperation(async () => {
    const rows = await prisma.$queryRaw<ClaimedScanRow[]>`
      WITH claimed AS (
        UPDATE scans
        SET status = 'IN_PROGRESS'::"ScanStatus", started_at = NOW()
        WHERE id IN (
          SELECT id
          FROM scans
          WHERE status = 'PENDING'::"ScanStatus"
          ORDER BY created_at ASC, id ASC
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        )
        RETURNING id, resource_id, created_at, started_at
      ),
      revised AS (
        UPDATE resources r
        SET scan_revision = r.scan_revision + 1
        FROM claimed c
        WHERE r.id = c.resource_id
        RETURNING r.id, r.open_issues, r.last_scanned_at, r.scan_revision
      )
      SELECT
        c.id AS "id",
        c.resource_id AS "resourceId",
        c.started_at AS "startedAt",
        v.open_issues AS "openIssues",
        v.last_scanned_at AS "lastScannedAt",
        v.scan_revision AS "scanRevision"
      FROM claimed c
      JOIN revised v ON v.id = c.resource_id
      ORDER BY c.created_at ASC, c.id ASC
    `;

    return rows.map((row) => ({
      id: row.id,
      resourceId: row.resourceId,
      update: toScanUpdate({
        scanId: row.id,
        resourceId: row.resourceId,
        status: "IN_PROGRESS",
        openIssues: row.openIssues,
        lastScannedAt: row.lastScannedAt,
        scanRevision: row.scanRevision,
        updatedAt: row.startedAt,
      }),
    }));
  });
};

export const failInterruptedScans = async (failureReason: string): Promise<number> => {
  assertScanTransition("IN_PROGRESS", "FAILED");

  return runDatabaseOperation(async () => {
    const rows = await prisma.$queryRaw<Array<{ count: number }>>`
      WITH failed AS (
        UPDATE scans
        SET status = 'FAILED'::"ScanStatus", completed_at = NOW(), failure_reason = ${failureReason}
        WHERE status = 'IN_PROGRESS'::"ScanStatus"
        RETURNING resource_id
      ),
      revised AS (
        UPDATE resources r
        SET scan_revision = r.scan_revision + 1
        FROM failed f
        WHERE r.id = f.resource_id
      )
      SELECT COUNT(*)::int AS "count" FROM failed
    `;
    return rows[0]?.count ?? 0;
  });
};

export const markScanSucceeded = async (
  scanId: string,
  resourceId: string,
  issuesFound: number
): Promise<ScanUpdate> => {
  assertScanTransition("IN_PROGRESS", "SUCCEEDED");

  return runDatabaseOperation(async () => {
    return prisma.$transaction(async (tx) => {
      const completedAt = new Date();
      const updated = await tx.scan.updateMany({
        where: { id: scanId, status: "IN_PROGRESS" },
        data: { status: "SUCCEEDED", completedAt, issuesFound },
      });
      if (updated.count !== 1) {
        throw new InvalidScanTransitionError("IN_PROGRESS", "SUCCEEDED");
      }

      const resource = await tx.resource.update({
        where: { id: resourceId },
        data: {
          openIssues: issuesFound,
          lastScannedAt: completedAt,
          scanRevision: { increment: 1 },
        },
        select: { scanRevision: true },
      });

      return toScanUpdate({
        scanId,
        resourceId,
        status: "SUCCEEDED",
        openIssues: issuesFound,
        lastScannedAt: completedAt,
        scanRevision: resource.scanRevision,
        updatedAt: completedAt,
      });
    });
  });
};

export const markScanFailed = async (
  scanId: string,
  failureReason: string
): Promise<ScanUpdate> => {
  assertScanTransition("IN_PROGRESS", "FAILED");

  return runDatabaseOperation(async () => {
    const rows = await prisma.$queryRaw<FailedScanRow[]>`
      WITH failed AS (
        UPDATE scans
        SET status = 'FAILED'::"ScanStatus", completed_at = NOW(), failure_reason = ${failureReason}
        WHERE id = ${scanId}::uuid AND status = 'IN_PROGRESS'::"ScanStatus"
        RETURNING id, resource_id, completed_at
      ),
      revised AS (
        UPDATE resources r
        SET scan_revision = r.scan_revision + 1
        FROM failed f
        WHERE r.id = f.resource_id
        RETURNING r.id, r.open_issues, r.last_scanned_at, r.scan_revision
      )
      SELECT
        f.id AS "scanId",
        f.resource_id AS "resourceId",
        f.completed_at AS "completedAt",
        v.open_issues AS "openIssues",
        v.last_scanned_at AS "lastScannedAt",
        v.scan_revision AS "scanRevision"
      FROM failed f
      JOIN revised v ON v.id = f.resource_id
    `;

    const row = rows[0];
    if (rows.length !== 1 || row === undefined) {
      throw new InvalidScanTransitionError("IN_PROGRESS", "FAILED");
    }

    return toScanUpdate({
      scanId: row.scanId,
      resourceId: row.resourceId,
      status: "FAILED",
      openIssues: row.openIssues,
      lastScannedAt: row.lastScannedAt,
      scanRevision: row.scanRevision,
      updatedAt: row.completedAt,
    });
  });
};
