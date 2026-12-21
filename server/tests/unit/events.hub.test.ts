import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEventHub } from "../../src/modules/events/events.hub";
import type { EventStreamClient } from "../../src/modules/events/events.types";

class FakeClient extends EventEmitter {
  written: string[] = [];
  writableLength = 0;
  writableEnded = false;
  destroyed = false;
  failWrites = false;

  write = vi.fn((chunk: string): boolean => {
    if (this.failWrites) {
      throw new Error("write failed");
    }
    this.written.push(chunk);
    return true;
  });

  end = vi.fn((): void => {
    this.writableEnded = true;
    this.emit("close");
  });

  destroy = vi.fn((): void => {
    this.destroyed = true;
    this.emit("close");
  });

  asClient(): EventStreamClient {
    return this as unknown as EventStreamClient;
  }
}

const config = { heartbeatIntervalMs: 30_000, maxBufferedBytes: 1_000 };

describe("event hub", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("registers clients and broadcasts a framed event to each of them", () => {
    const hub = createEventHub(config);
    const first = new FakeClient();
    const second = new FakeClient();
    hub.addClient(first.asClient());
    hub.addClient(second.asClient());

    hub.broadcast("scan.updated", { scanId: "scan-1" });

    const frame = 'event: scan.updated\ndata: {"scanId":"scan-1"}\n\n';
    expect(hub.clientCount()).toBe(2);
    expect(first.written).toEqual([frame]);
    expect(second.written).toEqual([frame]);
  });

  it("removes a client when its connection closes and stops sending to it", () => {
    const hub = createEventHub(config);
    const gone = new FakeClient();
    const staying = new FakeClient();
    hub.addClient(gone.asClient());
    hub.addClient(staying.asClient());

    gone.emit("close");
    hub.broadcast("scan.updated", {});

    expect(hub.clientCount()).toBe(1);
    expect(gone.written).toEqual([]);
    expect(staying.written).toHaveLength(1);
    expect(gone.listenerCount("close")).toBe(0);
  });

  it("does not start a heartbeat without clients and stops it with the last client", () => {
    const hub = createEventHub(config);
    expect(vi.getTimerCount()).toBe(0);

    const client = new FakeClient();
    hub.addClient(client.asClient());
    expect(vi.getTimerCount()).toBe(1);

    client.emit("close");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("sends a heartbeat comment to every client on each interval", () => {
    const hub = createEventHub(config);
    const first = new FakeClient();
    const second = new FakeClient();
    hub.addClient(first.asClient());
    hub.addClient(second.asClient());

    vi.advanceTimersByTime(30_000);
    vi.advanceTimersByTime(30_000);

    expect(first.written).toEqual([": heartbeat\n\n", ": heartbeat\n\n"]);
    expect(second.written).toEqual([": heartbeat\n\n", ": heartbeat\n\n"]);
  });

  it("drops a slow client without affecting delivery to other clients", () => {
    const hub = createEventHub(config);
    const slow = new FakeClient();
    const fast = new FakeClient();
    slow.writableLength = 5_000;
    hub.addClient(slow.asClient());
    hub.addClient(fast.asClient());

    hub.broadcast("scan.updated", { n: 1 });
    hub.broadcast("scan.updated", { n: 2 });

    expect(slow.written).toEqual([]);
    expect(slow.destroy).toHaveBeenCalledTimes(1);
    expect(fast.written).toHaveLength(2);
    expect(hub.clientCount()).toBe(1);
  });

  it("drops a client whose write throws and keeps serving the others", () => {
    const hub = createEventHub(config);
    const broken = new FakeClient();
    const healthy = new FakeClient();
    broken.failWrites = true;
    hub.addClient(broken.asClient());
    hub.addClient(healthy.asClient());

    expect(() => {
      hub.broadcast("scan.updated", {});
    }).not.toThrow();

    expect(broken.destroy).toHaveBeenCalledTimes(1);
    expect(healthy.written).toHaveLength(1);
    expect(hub.clientCount()).toBe(1);
  });

  it("removes clients that already ended or were destroyed without writing", () => {
    const hub = createEventHub(config);
    const ended = new FakeClient();
    hub.addClient(ended.asClient());
    ended.writableEnded = true;

    hub.broadcast("scan.updated", {});

    expect(ended.write).not.toHaveBeenCalled();
    expect(hub.clientCount()).toBe(0);
  });

  it("ends every client and clears the heartbeat on closeAll", () => {
    const hub = createEventHub(config);
    const first = new FakeClient();
    const second = new FakeClient();
    hub.addClient(first.asClient());
    hub.addClient(second.asClient());

    hub.closeAll();

    expect(first.end).toHaveBeenCalledTimes(1);
    expect(second.end).toHaveBeenCalledTimes(1);
    expect(hub.clientCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does nothing when broadcasting with no clients", () => {
    const hub = createEventHub(config);

    expect(() => {
      hub.broadcast("scan.updated", {});
    }).not.toThrow();
  });
});
