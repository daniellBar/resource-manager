import type { Server } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { startServer } from "../../src/lifecycle/startup";

const fakeServer = {} as Server;

const createDeferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("startServer", () => {
  it("completes recovery before listening and before starting the scan runner", async () => {
    const calls: string[] = [];
    const recovery = createDeferred<number>();
    const steps = {
      recoverInterruptedScans: vi.fn(() => {
        calls.push("recover:begin");
        return recovery.promise.then((count) => {
          calls.push("recover:end");
          return count;
        });
      }),
      listen: vi.fn(() => {
        calls.push("listen");
        return Promise.resolve(fakeServer);
      }),
      startScanRunner: vi.fn(() => {
        calls.push("runner:start");
      }),
    };

    const started = startServer(steps);
    await Promise.resolve();

    expect(steps.listen).not.toHaveBeenCalled();
    expect(steps.startScanRunner).not.toHaveBeenCalled();

    recovery.resolve(4);
    await expect(started).resolves.toBe(fakeServer);

    expect(calls).toEqual(["recover:begin", "recover:end", "listen", "runner:start"]);
  });

  it("does not listen or start the runner when recovery fails", async () => {
    const failure = new Error("recovery failed");
    const steps = {
      recoverInterruptedScans: vi.fn().mockRejectedValue(failure),
      listen: vi.fn(),
      startScanRunner: vi.fn(),
    };

    await expect(startServer(steps)).rejects.toBe(failure);

    expect(steps.listen).not.toHaveBeenCalled();
    expect(steps.startScanRunner).not.toHaveBeenCalled();
  });

  it("does not start the scan runner when listening fails", async () => {
    const failure = new Error("EADDRINUSE");
    const steps = {
      recoverInterruptedScans: vi.fn().mockResolvedValue(0),
      listen: vi.fn().mockRejectedValue(failure),
      startScanRunner: vi.fn(),
    };

    await expect(startServer(steps)).rejects.toBe(failure);

    expect(steps.startScanRunner).not.toHaveBeenCalled();
  });
});
