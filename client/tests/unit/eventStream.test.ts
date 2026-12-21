import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEventStream } from "@/shared/realtime/eventStream";

type Listener = (event?: unknown) => void;

class FakeEventTarget {
  private listeners = new Map<string, Set<Listener>>();

  addEventListener(type: string, handler: Listener): void {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(handler);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, handler: Listener): void {
    this.listeners.get(type)?.delete(handler);
  }

  fire(type: string): void {
    this.listeners.get(type)?.forEach((handler) => handler());
  }
}

class FakeDocument extends FakeEventTarget {
  visibilityState: "visible" | "hidden" = "visible";
}

class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;

  readyState: number = FakeEventSource.CONNECTING;
  private listeners = new Map<string, Set<Listener>>();

  constructor(public readonly url: string) {
    createdEventSources.push(this);
  }

  addEventListener(type: string, handler: Listener): void {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(handler);
    this.listeners.set(type, set);
  }

  close(): void {
    this.readyState = FakeEventSource.CLOSED;
  }

  emitOpen(): void {
    this.readyState = FakeEventSource.OPEN;
    this.listeners.get("open")?.forEach((handler) => handler());
  }

  emitFatalError(): void {
    this.readyState = FakeEventSource.CLOSED;
    this.listeners.get("error")?.forEach((handler) => handler());
  }
}

let createdEventSources: FakeEventSource[] = [];
let fakeWindow: FakeEventTarget;
let fakeDocument: FakeDocument;

const latestEventSource = () =>
  createdEventSources[createdEventSources.length - 1];

beforeEach(() => {
  vi.useFakeTimers();
  createdEventSources = [];
  fakeWindow = new FakeEventTarget();
  fakeDocument = new FakeDocument();
  vi.stubGlobal("window", fakeWindow);
  vi.stubGlobal("document", fakeDocument);
  vi.stubGlobal("EventSource", FakeEventSource);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("event stream reconnection", () => {
  it("opens a single connection for the first subscriber and reuses it for a second", () => {
    const stream = createEventStream("https://api.test/events");

    const unsubscribeA = stream.subscribe("scan.updated", () => undefined);
    stream.subscribe("scan.updated", () => undefined);

    expect(createdEventSources).toHaveLength(1);
    unsubscribeA();
  });

  it("keeps retrying after many consecutive failures", () => {
    const stream = createEventStream("https://api.test/events");
    stream.subscribe("scan.updated", () => undefined);

    const FAILURE_COUNT = 8;
    for (let i = 0; i < FAILURE_COUNT; i += 1) {
      const current = latestEventSource();
      current.emitFatalError();
      vi.runOnlyPendingTimers();
    }

    expect(createdEventSources.length).toBe(FAILURE_COUNT + 1);
  });

  it("caps the reconnect delay instead of growing it without bound", () => {
    const stream = createEventStream("https://api.test/events");
    stream.subscribe("scan.updated", () => undefined);

    // Enough failures that an uncapped exponential delay would exceed 30s.
    for (let i = 0; i < 6; i += 1) {
      latestEventSource().emitFatalError();
      vi.advanceTimersByTime(30_000);
    }

    const countBefore = createdEventSources.length;
    latestEventSource().emitFatalError();
    vi.advanceTimersByTime(30_000);

    expect(createdEventSources.length).toBe(countBefore + 1);
  });

  it("resets the backoff delay after a successful connection", () => {
    const stream = createEventStream("https://api.test/events");
    stream.subscribe("scan.updated", () => undefined);

    latestEventSource().emitFatalError();
    vi.advanceTimersByTime(1_000);
    latestEventSource().emitOpen();

    latestEventSource().emitFatalError();
    const countBefore = createdEventSources.length;
    vi.advanceTimersByTime(999);
    expect(createdEventSources.length).toBe(countBefore);
    vi.advanceTimersByTime(1);
    expect(createdEventSources.length).toBe(countBefore + 1);
  });

  it("retries immediately when the network comes back online, cancelling the pending backoff wait", () => {
    const stream = createEventStream("https://api.test/events");
    stream.subscribe("scan.updated", () => undefined);

    latestEventSource().emitFatalError();
    const countBefore = createdEventSources.length;

    fakeWindow.fire("online");

    expect(createdEventSources.length).toBe(countBefore + 1);
  });

  it("retries immediately when the tab becomes visible again", () => {
    const stream = createEventStream("https://api.test/events");
    stream.subscribe("scan.updated", () => undefined);

    latestEventSource().emitFatalError();
    const countBefore = createdEventSources.length;

    fakeDocument.visibilityState = "visible";
    fakeDocument.fire("visibilitychange");

    expect(createdEventSources.length).toBe(countBefore + 1);
  });

  it("does not open a second connection when already connected and online fires", () => {
    const stream = createEventStream("https://api.test/events");
    stream.subscribe("scan.updated", () => undefined);
    latestEventSource().emitOpen();

    fakeWindow.fire("online");

    expect(createdEventSources).toHaveLength(1);
  });

  it("does not retry while no subscribers are registered", () => {
    const stream = createEventStream("https://api.test/events");
    const unsubscribe = stream.subscribe("scan.updated", () => undefined);
    latestEventSource().emitOpen();
    unsubscribe();

    vi.runOnlyPendingTimers();

    fakeWindow.fire("online");
    fakeDocument.fire("visibilitychange");
    vi.advanceTimersByTime(60_000);

    expect(createdEventSources).toHaveLength(1);
  });

  it("cancels a pending backoff wait and closes the connection once the last subscriber leaves", () => {
    const stream = createEventStream("https://api.test/events");
    const unsubscribe = stream.subscribe("scan.updated", () => undefined);

    latestEventSource().emitFatalError();
    unsubscribe();
    vi.runOnlyPendingTimers();

    const countBefore = createdEventSources.length;
    vi.advanceTimersByTime(60_000);

    expect(createdEventSources.length).toBe(countBefore);
  });

  it("keeps a single connection across an immediate unsubscribe/resubscribe cycle (React Strict Mode)", () => {
    const stream = createEventStream("https://api.test/events");

    const unsubscribe = stream.subscribe("scan.updated", () => undefined);
    unsubscribe();
    stream.subscribe("scan.updated", () => undefined);

    vi.runOnlyPendingTimers();

    expect(createdEventSources).toHaveLength(1);
    expect(latestEventSource().readyState).not.toBe(FakeEventSource.CLOSED);
  });
});
