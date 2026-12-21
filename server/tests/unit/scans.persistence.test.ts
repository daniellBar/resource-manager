import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryRaw, transaction, scanCreate, resourceUpdate } = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  transaction: vi.fn(),
  scanCreate: vi.fn(),
  resourceUpdate: vi.fn(),
}));

vi.mock("../../src/infrastructure/database/prisma", () => ({
  prisma: {
    $queryRaw: queryRaw,
    $transaction: transaction,
    scan: { create: scanCreate },
    resource: { update: resourceUpdate },
  },
}));

import {
  claimPendingScans,
  markScanFailed,
  markScanSucceeded,
} from "../../src/modules/scans/scans.execution";
import { InvalidScanTransitionError } from "../../src/modules/scans/scans.lifecycle";
import { createPendingScan } from "../../src/modules/scans/scans.repository";

const executedSql = (): string => {
  const [strings] = queryRaw.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
  return strings.join("?").replace(/\s+/g, " ");
};

describe("scan persistence update snapshots", () => {
  beforeEach(() => {
    queryRaw.mockReset();
    transaction.mockReset();
    scanCreate.mockReset();
    resourceUpdate.mockReset();
  });

  it("creates the PENDING scan and increments the resource revision in one transaction", async () => {
    const createOperation = Promise.resolve({
      id: "scan-1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const revisionOperation = Promise.resolve({
      openIssues: 9,
      lastScannedAt: new Date("2025-12-01T00:00:00.000Z"),
      scanRevision: 6,
    });
    scanCreate.mockReturnValue(createOperation);
    resourceUpdate.mockReturnValue(revisionOperation);
    transaction.mockImplementation(async (operations: Promise<unknown>[]) =>
      Promise.all(operations)
    );

    const update = await createPendingScan("resource-1");

    expect(transaction).toHaveBeenCalledOnce();
    expect(transaction.mock.calls[0]?.[0]).toEqual([createOperation, revisionOperation]);
    expect(resourceUpdate).toHaveBeenCalledWith({
      where: { id: "resource-1" },
      data: { scanRevision: { increment: 1 } },
      select: { openIssues: true, lastScannedAt: true, scanRevision: true },
    });
    expect(update).toEqual({
      scanId: "scan-1",
      resourceId: "resource-1",
      status: "PENDING",
      openIssues: 9,
      lastScannedAt: "2025-12-01T00:00:00.000Z",
      scanRevision: 6,
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
  });

  it("rethrows a unique constraint conflict from the PENDING transaction unchanged", async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
      code: "P2002",
      clientVersion: "test",
    });
    transaction.mockRejectedValue(conflict);

    await expect(createPendingScan("resource-1")).rejects.toBe(conflict);
  });

  it("returns an IN_PROGRESS snapshot with the current resource values for each claimed scan", async () => {
    queryRaw.mockResolvedValue([
      {
        id: "scan-1",
        resourceId: "resource-1",
        startedAt: new Date("2026-01-01T00:00:05.000Z"),
        openIssues: 8,
        lastScannedAt: new Date("2025-12-01T00:00:00.000Z"),
        scanRevision: 4,
      },
      {
        id: "scan-2",
        resourceId: "resource-2",
        startedAt: new Date("2026-01-01T00:00:05.000Z"),
        openIssues: 0,
        lastScannedAt: null,
        scanRevision: 1,
      },
    ]);

    const claimed = await claimPendingScans(5);

    expect(claimed).toEqual([
      {
        id: "scan-1",
        resourceId: "resource-1",
        update: {
          scanId: "scan-1",
          resourceId: "resource-1",
          status: "IN_PROGRESS",
          openIssues: 8,
          lastScannedAt: "2025-12-01T00:00:00.000Z",
          scanRevision: 4,
          updatedAt: "2026-01-01T00:00:05.000Z",
        },
      },
      {
        id: "scan-2",
        resourceId: "resource-2",
        update: {
          scanId: "scan-2",
          resourceId: "resource-2",
          status: "IN_PROGRESS",
          openIssues: 0,
          lastScannedAt: null,
          scanRevision: 1,
          updatedAt: "2026-01-01T00:00:05.000Z",
        },
      },
    ]);
  });

  it("claims scans and increments their resource revisions in the same statement", async () => {
    queryRaw.mockResolvedValue([]);

    await claimPendingScans(5);

    expect(queryRaw).toHaveBeenCalledOnce();
    const sql = executedSql();
    expect(sql).toContain("SET status = 'IN_PROGRESS'");
    expect(sql).toContain("SET scan_revision = r.scan_revision + 1 FROM claimed c");
    expect(sql).toContain('v.scan_revision AS "scanRevision"');
  });

  it("does not query when the claim limit is zero", async () => {
    expect(await claimPendingScans(0)).toEqual([]);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it("returns a SUCCEEDED snapshot built from the committed write", async () => {
    const tx = {
      scan: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      resource: { update: vi.fn().mockResolvedValue({ scanRevision: 5 }) },
    };
    transaction.mockImplementation(async (callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx)
    );

    const update = await markScanSucceeded("scan-1", "resource-1", 7);

    expect(update).toMatchObject({
      scanId: "scan-1",
      resourceId: "resource-1",
      status: "SUCCEEDED",
      openIssues: 7,
      scanRevision: 5,
    });
    expect(update.lastScannedAt).toBe(update.updatedAt);
    expect(tx.resource.update).toHaveBeenCalledWith({
      where: { id: "resource-1" },
      data: {
        openIssues: 7,
        lastScannedAt: new Date(update.updatedAt),
        scanRevision: { increment: 1 },
      },
      select: { scanRevision: true },
    });
  });

  it("rejects a SUCCEEDED transition for a scan that is not in progress", async () => {
    const tx = {
      scan: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      resource: { update: vi.fn() },
    };
    transaction.mockImplementation(async (callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx)
    );

    await expect(markScanSucceeded("scan-1", "resource-1", 7)).rejects.toBeInstanceOf(
      InvalidScanTransitionError
    );
    expect(tx.resource.update).not.toHaveBeenCalled();
  });

  it("returns a FAILED snapshot that preserves the previous resource results", async () => {
    queryRaw.mockResolvedValue([
      {
        scanId: "scan-1",
        resourceId: "resource-1",
        completedAt: new Date("2026-01-01T00:00:09.000Z"),
        openIssues: 12,
        lastScannedAt: new Date("2025-12-01T00:00:00.000Z"),
        scanRevision: 8,
      },
    ]);

    const update = await markScanFailed("scan-1", "Simulated scan failure");

    expect(update).toEqual({
      scanId: "scan-1",
      resourceId: "resource-1",
      status: "FAILED",
      openIssues: 12,
      lastScannedAt: "2025-12-01T00:00:00.000Z",
      scanRevision: 8,
      updatedAt: "2026-01-01T00:00:09.000Z",
    });
    const sql = executedSql();
    expect(sql).toContain("SET status = 'FAILED'");
    expect(sql).toContain("SET scan_revision = r.scan_revision + 1 FROM failed f");
  });

  it("rejects a FAILED transition for a scan that is not in progress", async () => {
    queryRaw.mockResolvedValue([]);

    await expect(markScanFailed("scan-1", "reason")).rejects.toBeInstanceOf(
      InvalidScanTransitionError
    );
  });
});
