import { Prisma } from "@prisma/client";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";
import { onScansPending, onScanUpdated } from "../../src/modules/scans/scans.events";
import type { ScanUpdate } from "../../src/modules/scans/scans.types";

const {
  createPendingScan,
  findActiveScanResourceIds,
  findExistingResourceIds,
  findScanById,
  findScansByResourceId,
  resourceExists,
} = vi.hoisted(() => ({
  createPendingScan: vi.fn(),
  findActiveScanResourceIds: vi.fn(),
  findExistingResourceIds: vi.fn(),
  findScanById: vi.fn(),
  findScansByResourceId: vi.fn(),
  resourceExists: vi.fn(),
}));

vi.mock("../../src/modules/scans/scans.repository", () => ({
  createPendingScan,
  findActiveScanResourceIds,
  findScanById,
  findScansByResourceId,
}));

vi.mock("../../src/modules/resources/resources.repository", () => ({
  findExistingResourceIds,
  resourceExists,
}));

const app = createApp();

const pendingScan = {
  id: "11111111-1111-4111-8111-111111111111",
  resourceId: "resource-1",
  status: "PENDING" as const,
  createdAt: "2026-01-01T00:00:00.000Z",
  startedAt: null,
  completedAt: null,
  issuesFound: null,
  failureReason: null,
};

const pendingUpdate = (overrides: Partial<ScanUpdate> = {}): ScanUpdate => ({
  scanId: pendingScan.id,
  resourceId: "resource-1",
  status: "PENDING",
  openIssues: 4,
  lastScannedAt: null,
  scanRevision: 1,
  updatedAt: pendingScan.createdAt,
  ...overrides,
});

const acceptedScan = (overrides: Partial<ScanUpdate> = {}): ScanUpdate & { status: "PENDING" } => ({
  ...pendingUpdate(overrides),
  status: "PENDING",
});

const uniqueViolation = (): Prisma.PrismaClientKnownRequestError => {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
  });
};

describe("POST /api/v1/scans", () => {
  beforeEach(() => {
    createPendingScan.mockReset();
    findActiveScanResourceIds.mockReset();
    findExistingResourceIds.mockReset();
    findScanById.mockReset();
    findScansByResourceId.mockReset();
    resourceExists.mockReset();
  });

  it("initiates a scan for one resource", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1"]);
    findActiveScanResourceIds.mockResolvedValue([]);
    createPendingScan.mockResolvedValue(pendingUpdate());

    const res = await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1"] });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({
      accepted: [acceptedScan()],
      skipped: [],
    });
    expect(createPendingScan).toHaveBeenCalledOnce();
    expect(createPendingScan).toHaveBeenCalledWith("resource-1");
  });

  it("initiates scans in bulk and keeps request order", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1", "resource-2", "resource-3"]);
    findActiveScanResourceIds.mockResolvedValue([]);
    createPendingScan
      .mockResolvedValueOnce(pendingUpdate({ scanId: "scan-1", resourceId: "resource-1" }))
      .mockResolvedValueOnce(pendingUpdate({ scanId: "scan-2", resourceId: "resource-2" }))
      .mockResolvedValueOnce(pendingUpdate({ scanId: "scan-3", resourceId: "resource-3" }));

    const res = await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1", "resource-2", "resource-3"] });

    expect(res.status).toBe(202);
    expect(res.body.accepted).toEqual([
      acceptedScan({ scanId: "scan-1", resourceId: "resource-1" }),
      acceptedScan({ scanId: "scan-2", resourceId: "resource-2" }),
      acceptedScan({ scanId: "scan-3", resourceId: "resource-3" }),
    ]);
    expect(res.body.skipped).toEqual([]);
  });

  it("partially accepts a bulk request", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1", "resource-2", "resource-3"]);
    findActiveScanResourceIds.mockResolvedValue(["resource-2"]);
    createPendingScan
      .mockResolvedValueOnce(pendingUpdate({ scanId: "scan-101", resourceId: "resource-1" }))
      .mockResolvedValueOnce(pendingUpdate({ scanId: "scan-102", resourceId: "resource-3" }));

    const res = await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1", "resource-2", "resource-3"] });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({
      accepted: [
        acceptedScan({ scanId: "scan-101", resourceId: "resource-1" }),
        acceptedScan({ scanId: "scan-102", resourceId: "resource-3" }),
      ],
      skipped: [{ resourceId: "resource-2", reason: "SCAN_ALREADY_ACTIVE" }],
    });
    expect(createPendingScan).toHaveBeenCalledTimes(2);
  });

  it("skips missing resources without blocking eligible ones", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1"]);
    findActiveScanResourceIds.mockResolvedValue([]);
    createPendingScan.mockResolvedValue(pendingUpdate());

    const res = await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1", "missing"] });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({
      accepted: [acceptedScan()],
      skipped: [{ resourceId: "missing", reason: "RESOURCE_NOT_FOUND" }],
    });
  });

  it("treats a unique constraint conflict as SCAN_ALREADY_ACTIVE for that resource only", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1", "resource-3"]);
    findActiveScanResourceIds.mockResolvedValue([]);
    createPendingScan
      .mockRejectedValueOnce(uniqueViolation())
      .mockResolvedValueOnce(pendingUpdate({ scanId: "scan-102", resourceId: "resource-3" }));

    const res = await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1", "resource-3"] });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({
      accepted: [acceptedScan({ scanId: "scan-102", resourceId: "resource-3" })],
      skipped: [{ resourceId: "resource-1", reason: "SCAN_ALREADY_ACTIVE" }],
    });
  });

  it("returns 409 when no resources are eligible", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-2"]);
    findActiveScanResourceIds.mockResolvedValue(["resource-2"]);

    const res = await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-2", "missing"] });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      accepted: [],
      skipped: [
        { resourceId: "resource-2", reason: "SCAN_ALREADY_ACTIVE" },
        { resourceId: "missing", reason: "RESOURCE_NOT_FOUND" },
      ],
    });
    expect(createPendingScan).not.toHaveBeenCalled();
  });

  it("deduplicates resource ids before initiation", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1"]);
    findActiveScanResourceIds.mockResolvedValue([]);
    createPendingScan.mockResolvedValue(pendingUpdate());

    const res = await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1", "resource-1"] });

    expect(res.status).toBe(202);
    expect(res.body.accepted).toHaveLength(1);
    expect(findExistingResourceIds).toHaveBeenCalledWith(["resource-1"]);
    expect(createPendingScan).toHaveBeenCalledOnce();
  });

  it("notifies the scan runner once when scans were accepted", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1", "resource-2"]);
    findActiveScanResourceIds.mockResolvedValue([]);
    createPendingScan
      .mockResolvedValueOnce(pendingUpdate({ scanId: "scan-1", resourceId: "resource-1" }))
      .mockResolvedValueOnce(pendingUpdate({ scanId: "scan-2", resourceId: "resource-2" }));
    const listener = vi.fn();
    const unsubscribe = onScansPending(listener);

    await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1", "resource-2"] });
    unsubscribe();

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does not notify the scan runner when nothing was accepted", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1"]);
    findActiveScanResourceIds.mockResolvedValue(["resource-1"]);
    const listener = vi.fn();
    const unsubscribe = onScansPending(listener);

    await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1", "missing"] });
    unsubscribe();

    expect(listener).not.toHaveBeenCalled();
  });

  it("publishes the PENDING snapshot persisted with the scan for each accepted scan", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1", "resource-2"]);
    findActiveScanResourceIds.mockResolvedValue(["resource-2"]);
    createPendingScan.mockResolvedValue(
      pendingUpdate({
        scanId: "scan-1",
        resourceId: "resource-1",
        openIssues: 9,
        lastScannedAt: "2025-12-01T00:00:00.000Z",
        scanRevision: 6,
      })
    );
    const listener = vi.fn();
    const unsubscribe = onScanUpdated(listener);

    await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1", "resource-2", "missing"] });
    unsubscribe();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({
      scanId: "scan-1",
      resourceId: "resource-1",
      status: "PENDING",
      openIssues: 9,
      lastScannedAt: "2025-12-01T00:00:00.000Z",
      scanRevision: 6,
      updatedAt: pendingScan.createdAt,
    });
  });

  it("does not publish a scan update when the scan could not be persisted", async () => {
    findExistingResourceIds.mockResolvedValue(["resource-1"]);
    findActiveScanResourceIds.mockResolvedValue([]);
    createPendingScan.mockRejectedValue(uniqueViolation());
    const listener = vi.fn();
    const unsubscribe = onScanUpdated(listener);

    await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: ["resource-1"] });
    unsubscribe();

    expect(listener).not.toHaveBeenCalled();
  });

  it("rejects invalid initiation payloads", async () => {
    const empty = await request(app).post("/api/v1/scans").send({ resourceIds: [] });
    const missing = await request(app).post("/api/v1/scans").send({});
    const tooMany = await request(app)
      .post("/api/v1/scans")
      .send({ resourceIds: Array.from({ length: 101 }, (_, index) => `resource-${index}`) });

    expect(empty.status).toBe(400);
    expect(missing.status).toBe(400);
    expect(tooMany.status).toBe(400);
    expect(empty.body.error).toMatchObject({ message: "Validation failed", statusCode: 400 });
    expect(findExistingResourceIds).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/scans/:id", () => {
  beforeEach(() => {
    findScanById.mockReset();
  });

  it("returns one scan", async () => {
    findScanById.mockResolvedValue(pendingScan);

    const res = await request(app).get(`/api/v1/scans/${pendingScan.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: pendingScan });
    expect(findScanById).toHaveBeenCalledWith(pendingScan.id);
  });

  it("returns 404 when the scan does not exist", async () => {
    findScanById.mockResolvedValue(null);

    const res = await request(app).get("/api/v1/scans/22222222-2222-4222-8222-222222222222");

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({
      message: "Scan not found",
      statusCode: 404,
    });
  });

  it("rejects a non-uuid scan id", async () => {
    const res = await request(app).get("/api/v1/scans/not-a-uuid");

    expect(res.status).toBe(400);
    expect(findScanById).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/resources/:id/scans", () => {
  beforeEach(() => {
    resourceExists.mockReset();
    findScansByResourceId.mockReset();
  });

  it("returns scan history newest first", async () => {
    resourceExists.mockResolvedValue(true);
    findScansByResourceId.mockResolvedValue([pendingScan]);

    const res = await request(app).get("/api/v1/resources/resource-1/scans");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [pendingScan] });
    expect(findScansByResourceId).toHaveBeenCalledWith("resource-1");
  });

  it("returns 404 when the resource does not exist", async () => {
    resourceExists.mockResolvedValue(false);

    const res = await request(app).get("/api/v1/resources/missing/scans");

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({
      message: "Resource not found",
      statusCode: 404,
    });
    expect(findScansByResourceId).not.toHaveBeenCalled();
  });
});
