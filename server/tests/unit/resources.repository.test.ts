import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryRaw, transaction, findMany, count, findUnique } = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  transaction: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("../../src/infrastructure/database/prisma", () => ({
  prisma: {
    $queryRaw: queryRaw,
    $transaction: transaction,
    resource: { findMany, count, findUnique },
  },
}));

import { findResourceById, findResources } from "../../src/modules/resources/resources.repository";
import type { ListResourcesQuery } from "../../src/modules/resources/resources.types";

const SNAPSHOT_OPTIONS = { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead };

const resourceRow = {
  id: "r-001",
  name: "payments-api",
  type: "ECS",
  provider: "aws",
  region: "us-east-1",
  environment: "production",
  criticality: "high",
  tags: ["pci"],
  owner: "payments-platform",
  openIssues: 6,
  lastScannedAt: new Date("2026-01-01T00:00:10.000Z"),
  scanRevision: 7,
  scans: [{ status: "SUCCEEDED" }],
};

const expectedResource = {
  id: "r-001",
  name: "payments-api",
  type: "ECS",
  provider: "aws",
  region: "us-east-1",
  environment: "production",
  criticality: "high",
  tags: ["pci"],
  owner: "payments-platform",
  openIssues: 6,
  scanStatus: "SUCCEEDED",
  lastScannedAt: "2026-01-01T00:00:10.000Z",
  scanRevision: 7,
};

const listQuery = (overrides: Partial<ListResourcesQuery> = {}): ListResourcesQuery => ({
  search: "",
  sortOrder: "asc",
  page: 0,
  pageSize: 10,
  ...overrides,
});

describe("resource reads", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns the scan revision with the scan fields read in one repeatable-read snapshot", async () => {
    transaction.mockResolvedValue([[resourceRow], 1]);

    const list = await findResources(listQuery());

    expect(list).toEqual({ items: [expectedResource], total: 1 });
    expect(transaction).toHaveBeenCalledWith(expect.any(Array), SNAPSHOT_OPTIONS);
  });

  it("reads resources requested by id in one repeatable-read snapshot", async () => {
    const rawRow = { ...resourceRow, scans: undefined, scanStatus: "SUCCEEDED" };
    transaction.mockResolvedValue([[rawRow], [{ total: 1n }]]);

    const list = await findResources(listQuery({ ids: ["r-001"] }));

    expect(list).toEqual({ items: [expectedResource], total: 1 });
    expect(transaction).toHaveBeenCalledWith(expect.any(Array), SNAPSHOT_OPTIONS);
    const [strings] = queryRaw.mock.calls[0] as [TemplateStringsArray];
    expect(strings.join("?")).toContain('scan_revision AS "scanRevision"');
  });

  it("reads one resource in one repeatable-read snapshot", async () => {
    transaction.mockResolvedValue([resourceRow]);

    await expect(findResourceById("r-001")).resolves.toEqual(expectedResource);
    expect(transaction).toHaveBeenCalledWith(expect.any(Array), SNAPSHOT_OPTIONS);
  });
});
