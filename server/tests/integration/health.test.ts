import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app";

const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("GET /health", () => {
  it("returns 200 with only a liveness status and a server-generated request id", async () => {
    const app = createApp();

    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["x-request-id"]).toMatch(REQUEST_ID);
  });
});

describe("unknown routes", () => {
  it("returns a structured 404 error body", async () => {
    const app = createApp();

    const res = await request(app).get("/this-route-does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({ statusCode: 404 });
    expect(res.headers["x-request-id"]).toMatch(REQUEST_ID);
  });
});
