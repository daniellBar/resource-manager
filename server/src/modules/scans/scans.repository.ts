import {
  isPrismaForeignKeyError,
  isPrismaUniqueConstraintError,
  runDatabaseOperation,
} from "../../infrastructure/database/database-errors";
import { prisma } from "../../infrastructure/database/prisma";
import { isActiveScanStatus } from "./scans.lifecycle";
import { scanSelect, toScan, toScanUpdate } from "./scans.mappers";
import { SCAN_STATUSES, type Scan, type ScanUpdate } from "./scans.types";

const isPendingScanConflict = (error: unknown): boolean => {
  return isPrismaUniqueConstraintError(error) || isPrismaForeignKeyError(error);
};

export const findActiveScanResourceIds = async (resourceIds: string[]): Promise<string[]> => {
  if (resourceIds.length === 0) {
    return [];
  }

  return runDatabaseOperation(async () => {
    const rows = await prisma.scan.findMany({
      where: {
        resourceId: { in: resourceIds },
        status: { in: SCAN_STATUSES.filter(isActiveScanStatus) },
      },
      select: { resourceId: true },
    });
    return rows.map((row) => row.resourceId);
  });
};

export const createPendingScan = async (resourceId: string): Promise<ScanUpdate> => {
  return runDatabaseOperation(
    async () => {
      const [scan, resource] = await prisma.$transaction([
        prisma.scan.create({
          data: { resourceId, status: "PENDING" },
          select: { id: true, createdAt: true },
        }),
        prisma.resource.update({
          where: { id: resourceId },
          data: { scanRevision: { increment: 1 } },
          select: { openIssues: true, lastScannedAt: true, scanRevision: true },
        }),
      ]);

      return toScanUpdate({
        scanId: scan.id,
        resourceId,
        status: "PENDING",
        openIssues: resource.openIssues,
        lastScannedAt: resource.lastScannedAt,
        scanRevision: resource.scanRevision,
        updatedAt: scan.createdAt,
      });
    },
    { keepOriginalError: isPendingScanConflict }
  );
};

export const findScanById = async (id: string): Promise<Scan | null> => {
  return runDatabaseOperation(async () => {
    const row = await prisma.scan.findUnique({
      where: { id },
      select: scanSelect,
    });
    return row === null ? null : toScan(row);
  });
};

export const findScansByResourceId = async (resourceId: string): Promise<Scan[]> => {
  return runDatabaseOperation(async () => {
    const rows = await prisma.scan.findMany({
      where: { resourceId },
      select: scanSelect,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(toScan);
  });
};
