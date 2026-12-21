import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app";

const { findResources, findResourceById, findExistingResourceIds, resourceExists } = vi.hoisted(
  () => ({
    findResources: vi.fn(),
    findResourceById: vi.fn(),
    findExistingResourceIds: vi.fn(),
    resourceExists: vi.fn(),
  })
);

vi.mock("../../src/modules/resources/resources.repository", () => ({
  findResources,
  findResourceById,
  findExistingResourceIds,
  resourceExists,
}));

const app = createApp();

const sampleResource = {
  id: "r-001",
  name: "payments-api",
  type: "ECS",
  provider: "aws",
  region: "us-east-1",
  environment: "production",
  criticality: "high",
  tags: ["pci"],
  owner: "payments-platform",
  openIssues: 3,
  scanStatus: null,
  lastScannedAt: null,
  scanRevision: 0,
};

describe("GET /api/v1/resources", () => {
  beforeEach(() => {
    findResources.mockReset();
    findResourceById.mockReset();
  });

  it("returns the repository page in the API envelope", async () => {
    findResources.mockResolvedValue({ items: [sampleResource], total: 15 });

    const res = await request(app)
      .get("/api/v1/resources")
      .query({ search: "payments", page: "1" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: [sampleResource],
      meta: { page: 1, pageSize: 10, total: 15 },
    });
    expect(findResources).toHaveBeenCalledWith(
      expect.objectContaining({ search: "payments", page: 1, pageSize: 10 })
    );
  });

  it("rejects an unknown filter and a sort order without a field", async () => {
    const invalidProvider = await request(app)
      .get("/api/v1/resources")
      .query({ provider: "digitalocean" });
    const sortOrderOnly = await request(app).get("/api/v1/resources").query({ sortOrder: "desc" });

    expect(invalidProvider.status).toBe(400);
    expect(invalidProvider.body.error).toMatchObject({
      message: "Validation failed",
      statusCode: 400,
    });
    expect(invalidProvider.body.error.details).toBeDefined();
    expect(sortOrderOnly.status).toBe(400);
    expect(findResources).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/resources/:id", () => {
  beforeEach(() => {
    findResources.mockReset();
    findResourceById.mockReset();
  });

  it("returns one resource", async () => {
    findResourceById.mockResolvedValue(sampleResource);

    const res = await request(app).get("/api/v1/resources/r-001");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: sampleResource });
    expect(findResourceById).toHaveBeenCalledWith("r-001");
  });

  it("returns a structured 404 when the resource does not exist", async () => {
    findResourceById.mockResolvedValue(null);

    const res = await request(app).get("/api/v1/resources/missing");

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({
      message: "Resource not found",
      statusCode: 404,
    });
  });
});
