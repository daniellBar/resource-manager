import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { eventHub } from "../../src/modules/events/events.hub";
import { connectScanEventsToClients } from "../../src/modules/events/events.service";
import { publishScanUpdated } from "../../src/modules/scans/scans.events";
import type { ScanUpdate } from "../../src/modules/scans/scans.types";

const update: ScanUpdate = {
  scanId: "scan-1",
  resourceId: "resource-1",
  status: "SUCCEEDED",
  openIssues: 4,
  lastScannedAt: "2026-01-01T00:00:10.000Z",
  scanRevision: 3,
  updatedAt: "2026-01-01T00:00:10.000Z",
};

let server: Server;
let baseUrl: string;
let disconnect: () => void;
const controllers: AbortController[] = [];

const readUntil = async (
  response: Response,
  predicate: (text: string) => boolean
): Promise<string> => {
  if (response.body === null) {
    throw new Error("Missing response body");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (!predicate(text)) {
    const chunk = await reader.read();
    if (chunk.done) {
      break;
    }
    text += decoder.decode(chunk.value as Uint8Array, { stream: true });
  }
  reader.releaseLock();
  return text;
};

const connect = async (headers: Record<string, string> = {}): Promise<Response> => {
  const controller = new AbortController();
  controllers.push(controller);
  return fetch(`${baseUrl}/api/v1/events`, { headers, signal: controller.signal });
};

describe("GET /api/v1/events", () => {
  beforeAll(async () => {
    server = createApp().listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    disconnect = connectScanEventsToClients();
  });

  afterEach(async () => {
    controllers.splice(0).forEach((controller) => {
      controller.abort();
    });
    await expect.poll(() => eventHub.clientCount()).toBe(0);
  });

  afterAll(async () => {
    disconnect();
    eventHub.closeAll();
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
      server.closeAllConnections();
    });
  });

  it("opens an uncompressed event stream with the required headers", async () => {
    const response = await connect({
      "Accept-Encoding": "gzip, br",
      Origin: "http://localhost:3000",
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-cache, no-transform");
    expect(response.headers.get("x-accel-buffering")).toBe("no");
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:3000");
    expect(eventHub.clientCount()).toBe(1);
  });

  it("delivers published scan updates immediately as scan.updated events", async () => {
    const response = await connect({ "Accept-Encoding": "gzip" });
    await expect.poll(() => eventHub.clientCount()).toBe(1);

    publishScanUpdated(update);
    const text = await readUntil(response, (value) => value.includes("event: scan.updated"));

    expect(text).toContain(`event: scan.updated\ndata: ${JSON.stringify(update)}\n\n`);
  });

  it("fans one update out to every connected client", async () => {
    const first = await connect();
    const second = await connect();
    await expect.poll(() => eventHub.clientCount()).toBe(2);

    publishScanUpdated(update);

    const texts = await Promise.all([
      readUntil(first, (value) => value.includes("scan.updated")),
      readUntil(second, (value) => value.includes("scan.updated")),
    ]);
    texts.forEach((text) => {
      expect(text).toContain(JSON.stringify(update));
    });
  });

  it("unregisters a client when it disconnects and keeps serving the others", async () => {
    const leaving = new AbortController();
    const leavingResponse = await fetch(`${baseUrl}/api/v1/events`, { signal: leaving.signal });
    const staying = await connect();
    await expect.poll(() => eventHub.clientCount()).toBe(2);

    leaving.abort();
    await expect.poll(() => eventHub.clientCount()).toBe(1);
    publishScanUpdated(update);
    const text = await readUntil(staying, (value) => value.includes("scan.updated"));

    expect(leavingResponse.status).toBe(200);
    expect(text).toContain(JSON.stringify(update));
  });

  it("ends open streams when the hub closes all clients", async () => {
    const response = await connect();
    await expect.poll(() => eventHub.clientCount()).toBe(1);

    eventHub.closeAll();
    const text = await readUntil(response, () => false);

    expect(text).toContain("retry:");
    expect(eventHub.clientCount()).toBe(0);
  });
});
