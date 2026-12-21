import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  scanUpdateMany: vi.fn(),
  scanUpdate: vi.fn(),
  scanDeleteMany: vi.fn(),
  resourceUpdate: vi.fn(),
  resourceUpdateMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("../../src/infrastructure/database/prisma", () => ({
  prisma: {
    $queryRaw: mocks.queryRaw,
    scan: {
      updateMany: mocks.scanUpdateMany,
      update: mocks.scanUpdate,
      deleteMany: mocks.scanDeleteMany,
    },
    resource: { update: mocks.resourceUpdate, updateMany: mocks.resourceUpdateMany },
    $transaction: mocks.transaction,
  },
  disconnectDatabase: vi.fn(),
}));

import { AppError } from "../../src/errors/app-error";
import { failInterruptedScans } from "../../src/modules/scans/scans.execution";
import {
  INTERRUPTED_SCAN_FAILURE_REASON,
  recoverInterruptedScans,
} from "../../src/modules/scans/scans.service";

const executedQuery = () => {
  const [strings, ...values] = mocks.queryRaw.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
  return { sql: strings.join("?").replace(/\s+/g, " "), values };
};

describe("failInterruptedScans", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.queryRaw.mockResolvedValue([{ count: 3 }]);
  });

  it("moves IN_PROGRESS scans to FAILED with completedAt and the failure reason in one statement", async () => {
    const count = await failInterruptedScans("interrupted");

    expect(count).toBe(3);
    expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
    const { sql, values } = executedQuery();
    expect(sql).toContain(
      "SET status = 'FAILED'::\"ScanStatus\", completed_at = NOW(), failure_reason = ?"
    );
    expect(values).toEqual(["interrupted"]);
  });

  it("only targets IN_PROGRESS scans, leaving PENDING, SUCCEEDED and FAILED scans unchanged", async () => {
    await failInterruptedScans("interrupted");

    const { sql } = executedQuery();
    expect(sql).toContain("WHERE status = 'IN_PROGRESS'::\"ScanStatus\" RETURNING resource_id");
    expect(mocks.scanUpdate).not.toHaveBeenCalled();
    expect(mocks.scanDeleteMany).not.toHaveBeenCalled();
  });

  it("increments the revision of affected resources and keeps their previous scan results", async () => {
    await failInterruptedScans("interrupted");

    const { sql } = executedQuery();
    expect(sql).toContain(
      "UPDATE resources r SET scan_revision = r.scan_revision + 1 FROM failed f WHERE r.id = f.resource_id"
    );
    expect(sql).not.toContain("open_issues");
    expect(sql).not.toContain("last_scanned_at");
    expect(mocks.resourceUpdate).not.toHaveBeenCalled();
    expect(mocks.resourceUpdateMany).not.toHaveBeenCalled();
  });

  it("returns zero when there is nothing to recover", async () => {
    mocks.queryRaw.mockResolvedValue([{ count: 0 }]);

    await expect(failInterruptedScans("interrupted")).resolves.toBe(0);
  });

  it("wraps database failures so startup can fail", async () => {
    mocks.queryRaw.mockRejectedValue(new Error("connection lost"));

    await expect(failInterruptedScans("interrupted")).rejects.toBeInstanceOf(AppError);
  });
});

describe("recoverInterruptedScans", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.queryRaw.mockResolvedValue([{ count: 2 }]);
  });

  it("fails interrupted scans with a restart reason and returns the recovered count", async () => {
    const recovered = await recoverInterruptedScans();

    expect(recovered).toBe(2);
    expect(executedQuery().values).toEqual([INTERRUPTED_SCAN_FAILURE_REASON]);
    expect(INTERRUPTED_SCAN_FAILURE_REASON.toLowerCase()).toContain("server restart");
  });

  it("propagates database errors instead of swallowing them", async () => {
    mocks.queryRaw.mockRejectedValue(new Error("connection lost"));

    await expect(recoverInterruptedScans()).rejects.toBeInstanceOf(AppError);
  });
});
