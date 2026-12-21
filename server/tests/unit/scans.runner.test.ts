import pino from "pino";
import { afterEach, describe, expect, it, vi } from "vitest";
import { notifyScansPending, onScansPending } from "../../src/modules/scans/scans.events";
import { InvalidScanTransitionError } from "../../src/modules/scans/scans.lifecycle";
import {
  createScanRunner,
  type ScanRunner,
  type ScanRunnerDeps,
} from "../../src/modules/scans/scans.runner";
import type {
  ClaimedScan,
  ScanOutcome,
  ScanRunnerConfig,
} from "../../src/modules/scans/scans.types";

const config: ScanRunnerConfig = {
  maxConcurrentScans: 2,
  retry: { maxAttempts: 3, initialDelayMs: 100, backoffFactor: 2 },
  simulation: {
    minDurationMs: 5_000,
    maxDurationMs: 15_000,
    failureProbability: 0.15,
    maxIssuesFound: 10,
  },
};

const scans = (count: number, from = 1): ClaimedScan[] => {
  return Array.from({ length: count }, (_, index) => ({
    id: `scan-${from + index}`,
    resourceId: `resource-${from + index}`,
  }));
};

const createHarness = (initialPending: ClaimedScan[] = []) => {
  const pending = [...initialPending];
  const running: Array<(outcome: ScanOutcome) => void> = [];
  let peakRunning = 0;

  const claimPendingScans = vi.fn((limit: number) => Promise.resolve(pending.splice(0, limit)));
  const markScanSucceeded = vi
    .fn<ScanRunnerDeps["markScanSucceeded"]>()
    .mockResolvedValue(undefined);
  const markScanFailed = vi.fn<ScanRunnerDeps["markScanFailed"]>().mockResolvedValue(undefined);
  const sleep = vi.fn<ScanRunnerDeps["sleep"]>().mockResolvedValue(undefined);
  const simulateScan = vi.fn(
    () =>
      new Promise<ScanOutcome>((resolve) => {
        running.push(resolve);
        peakRunning = Math.max(peakRunning, running.length);
      })
  );

  const runner: ScanRunner = createScanRunner({
    config,
    claimPendingScans,
    markScanSucceeded,
    markScanFailed,
    simulateScan,
    sleep,
    subscribe: onScansPending,
    logger: pino({ level: "silent" }),
  });

  const finishNext = (outcome: ScanOutcome): void => {
    const resolve = running.shift();
    if (resolve === undefined) {
      throw new Error("no running scan to finish");
    }
    resolve(outcome);
  };

  const shutDown = async (): Promise<void> => {
    let stopped = false;
    const stopping = runner.stop().then(() => {
      stopped = true;
    });
    while (!stopped) {
      while (running.length > 0) {
        running.shift()?.({ status: "SUCCEEDED", issuesFound: 0 });
      }
      await new Promise((resolve) => setImmediate(resolve));
    }
    await stopping;
  };

  return {
    runner,
    shutDown,
    pending,
    claimPendingScans,
    markScanSucceeded,
    markScanFailed,
    sleep,
    simulateScan,
    finishNext,
    runningCount: () => running.length,
    peakRunning: () => peakRunning,
  };
};

const succeeded = (issuesFound: number): ScanOutcome => ({ status: "SUCCEEDED", issuesFound });
const failed: ScanOutcome = { status: "FAILED", failureReason: "Simulated scan failure" };

let activeHarness: ReturnType<typeof createHarness> | null = null;

afterEach(async () => {
  vi.useRealTimers();
  await activeHarness?.shutDown();
  activeHarness = null;
});

const use = (harness: ReturnType<typeof createHarness>) => {
  activeHarness = harness;
  return harness;
};

describe("scan runner execution", () => {
  it("persists a successful scan with its issue count", async () => {
    const h = use(createHarness(scans(1)));
    h.runner.start();
    await vi.waitFor(() => expect(h.runningCount()).toBe(1));

    h.finishNext(succeeded(7));

    await vi.waitFor(() => expect(h.markScanSucceeded).toHaveBeenCalledTimes(1));
    expect(h.markScanSucceeded).toHaveBeenCalledWith("scan-1", "resource-1", 7);
    expect(h.markScanFailed).not.toHaveBeenCalled();
  });

  it("persists a simulated failure without touching resource results", async () => {
    const h = use(createHarness(scans(1)));
    h.runner.start();
    await vi.waitFor(() => expect(h.runningCount()).toBe(1));

    h.finishNext(failed);

    await vi.waitFor(() => expect(h.markScanFailed).toHaveBeenCalledTimes(1));
    expect(h.markScanFailed).toHaveBeenCalledWith("scan-1", "Simulated scan failure");
    expect(h.markScanSucceeded).not.toHaveBeenCalled();
  });

  it("marks a scan failed when the simulation throws unexpectedly", async () => {
    const h = use(createHarness(scans(2)));
    h.simulateScan.mockRejectedValueOnce(new Error("boom"));
    h.runner.start();

    await vi.waitFor(() => expect(h.markScanFailed).toHaveBeenCalledTimes(1));
    expect(h.markScanFailed).toHaveBeenCalledWith(
      "scan-1",
      "Unexpected error while running the scan"
    );
    await vi.waitFor(() => expect(h.runningCount()).toBe(1));
  });

  it("retries transient completion errors with backoff and then succeeds", async () => {
    const h = use(createHarness(scans(1)));
    h.markScanSucceeded
      .mockRejectedValueOnce(new Error("connection reset"))
      .mockRejectedValueOnce(new Error("connection reset"));
    h.runner.start();
    await vi.waitFor(() => expect(h.runningCount()).toBe(1));

    h.finishNext(succeeded(3));

    await vi.waitFor(() => expect(h.markScanSucceeded).toHaveBeenCalledTimes(3));
    expect(h.sleep.mock.calls).toEqual([[100], [200]]);
    expect(h.markScanFailed).not.toHaveBeenCalled();
  });

  it("does not retry an invalid transition", async () => {
    const h = use(createHarness(scans(1)));
    h.markScanSucceeded.mockRejectedValue(
      new InvalidScanTransitionError("IN_PROGRESS", "SUCCEEDED")
    );
    h.markScanFailed.mockRejectedValue(new InvalidScanTransitionError("IN_PROGRESS", "FAILED"));
    h.runner.start();
    await vi.waitFor(() => expect(h.runningCount()).toBe(1));

    h.finishNext(succeeded(1));

    await vi.waitFor(() => expect(h.markScanFailed).toHaveBeenCalledTimes(1));
    expect(h.markScanSucceeded).toHaveBeenCalledTimes(1);
    expect(h.sleep).not.toHaveBeenCalled();
  });
});

describe("scan runner concurrency", () => {
  it("claims only up to the concurrency limit, oldest first", async () => {
    const h = use(createHarness(scans(5)));
    h.runner.start();

    await vi.waitFor(() => expect(h.runningCount()).toBe(2));
    expect(h.claimPendingScans).toHaveBeenCalledTimes(1);
    expect(h.claimPendingScans).toHaveBeenCalledWith(2);
    expect(h.pending.map((scan) => scan.id)).toEqual(["scan-3", "scan-4", "scan-5"]);
  });

  it("starts the next scan when a slot frees up and never exceeds the limit", async () => {
    const h = use(createHarness(scans(5)));
    h.runner.start();
    await vi.waitFor(() => expect(h.runningCount()).toBe(2));

    for (let finished = 1; finished <= 5; finished += 1) {
      h.finishNext(succeeded(finished));
      await vi.waitFor(() => expect(h.markScanSucceeded).toHaveBeenCalledTimes(finished));
      if (finished <= 3) {
        await vi.waitFor(() => expect(h.runningCount()).toBe(2));
      }
    }

    expect(h.simulateScan).toHaveBeenCalledTimes(5);
    expect(h.peakRunning()).toBeLessThanOrEqual(2);
    expect(h.markScanSucceeded.mock.calls.map(([scanId]) => scanId)).toEqual([
      "scan-1",
      "scan-2",
      "scan-3",
      "scan-4",
      "scan-5",
    ]);
  });

  it("does not lose a notification that arrives while claiming", async () => {
    const h = use(createHarness());
    let releaseClaim: (() => void) | null = null;
    h.claimPendingScans.mockImplementationOnce(
      () =>
        new Promise<ClaimedScan[]>((resolve) => {
          releaseClaim = () => resolve([]);
        })
    );

    h.runner.start();
    await vi.waitFor(() => expect(releaseClaim).not.toBeNull());

    h.pending.push(...scans(1));
    notifyScansPending();
    notifyScansPending();
    releaseClaim!();

    await vi.waitFor(() => expect(h.runningCount()).toBe(1));
    expect(h.claimPendingScans).toHaveBeenCalledTimes(2);
  });
});

describe("scan runner activation and idleness", () => {
  it("claims newly created scans when notified", async () => {
    const h = use(createHarness());
    h.runner.start();
    await vi.waitFor(() => expect(h.claimPendingScans).toHaveBeenCalledTimes(1));

    h.pending.push(...scans(1));
    notifyScansPending();

    await vi.waitFor(() => expect(h.runningCount()).toBe(1));
    expect(h.claimPendingScans).toHaveBeenCalledTimes(2);
  });

  it("checks for persisted pending scans once on start and then stays idle", async () => {
    vi.useFakeTimers();
    const h = use(createHarness());

    h.runner.start();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);

    expect(h.claimPendingScans).toHaveBeenCalledTimes(1);
    expect(h.simulateScan).not.toHaveBeenCalled();
  });

  it("makes no further database calls after the last scan completes", async () => {
    vi.useFakeTimers();
    const h = use(createHarness(scans(1)));
    h.runner.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(h.runningCount()).toBe(1);

    h.finishNext(succeeded(0));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);

    expect(h.claimPendingScans).toHaveBeenCalledTimes(1);
    expect(h.markScanSucceeded).toHaveBeenCalledTimes(1);
  });
});

describe("scan runner shutdown", () => {
  it("stops claiming new scans and waits for active scans to finish", async () => {
    const h = use(createHarness(scans(3)));
    h.runner.start();
    await vi.waitFor(() => expect(h.runningCount()).toBe(2));

    let stopped = false;
    const stopping = h.runner.stop().then(() => {
      stopped = true;
    });

    notifyScansPending();
    h.finishNext(succeeded(1));
    await vi.waitFor(() => expect(h.markScanSucceeded).toHaveBeenCalledTimes(1));
    expect(stopped).toBe(false);

    h.finishNext(succeeded(2));
    await stopping;

    expect(stopped).toBe(true);
    expect(h.claimPendingScans).toHaveBeenCalledTimes(1);
    expect(h.simulateScan).toHaveBeenCalledTimes(2);
    expect(h.markScanSucceeded).toHaveBeenCalledTimes(2);
  });
});
