import { setTimeout as delay } from "node:timers/promises";
import type { Logger } from "pino";
import { logger as appLogger } from "../../infrastructure/logger/logger";
import { runWithRetry } from "../../shared/retry";
import { scanRunnerConfig } from "./scans.config";
import { onScansPending, publishScanUpdated } from "./scans.events";
import { claimPendingScans, markScanFailed, markScanSucceeded } from "./scans.execution";
import { assertScanTransition, InvalidScanTransitionError } from "./scans.lifecycle";
import { withScanUpdatePublishing } from "./scans.publisher";
import { simulateScan } from "./scans.simulator";
import type {
  ClaimedScan,
  ScanOutcome,
  ScanRunnerConfig,
  ScanSimulationConfig,
} from "./scans.types";

const UNEXPECTED_FAILURE_REASON = "Unexpected error while running the scan";

export interface ScanRunnerDeps {
  config: ScanRunnerConfig;
  claimPendingScans: (limit: number) => Promise<ClaimedScan[]>;
  markScanSucceeded: (scanId: string, resourceId: string, issuesFound: number) => Promise<void>;
  markScanFailed: (scanId: string, failureReason: string) => Promise<void>;
  simulateScan: (config: ScanSimulationConfig) => Promise<ScanOutcome>;
  sleep: (ms: number) => Promise<void>;
  subscribe: (listener: () => void) => () => void;
  logger: Logger;
}

export interface ScanRunner {
  start: () => void;
  stop: () => Promise<void>;
}

export const createScanRunner = (deps: ScanRunnerDeps): ScanRunner => {
  const { config, logger } = deps;
  const active = new Set<string>();
  const inFlight = new Set<Promise<void>>();

  let started = false;
  let stopping = false;
  let scheduling = false;
  let rescheduleRequested = false;
  let mayHavePending = false;
  let unsubscribe: (() => void) | null = null;
  let stopPromise: Promise<void> | null = null;

  const track = (promise: Promise<void>): void => {
    inFlight.add(promise);
    const release = () => {
      inFlight.delete(promise);
    };
    promise.then(release, release);
  };

  const runScanOperation = <T>(operationName: string, operation: () => Promise<T>): Promise<T> => {
    return runWithRetry(operationName, operation, config.retry, {
      sleep: deps.sleep,
      logger,
      isRetryable: (error) => !(error instanceof InvalidScanTransitionError),
    });
  };

  const recordUnexpectedFailure = async (scan: ClaimedScan): Promise<void> => {
    try {
      await runScanOperation("Marking scan as failed", () =>
        deps.markScanFailed(scan.id, UNEXPECTED_FAILURE_REASON)
      );
    } catch (error) {
      logger.error(
        { err: error, scanId: scan.id, resourceId: scan.resourceId },
        "Could not mark scan as failed; it stays IN_PROGRESS"
      );
    }
  };

  const completeScan = async (scan: ClaimedScan, outcome: ScanOutcome): Promise<void> => {
    assertScanTransition("IN_PROGRESS", outcome.status);

    if (outcome.status === "SUCCEEDED") {
      await runScanOperation("Completing scan", () =>
        deps.markScanSucceeded(scan.id, scan.resourceId, outcome.issuesFound)
      );
      return;
    }

    await runScanOperation("Failing scan", () =>
      deps.markScanFailed(scan.id, outcome.failureReason)
    );
  };

  const logScanOutcome = (scan: ClaimedScan, outcome: ScanOutcome, durationMs: number): void => {
    if (outcome.status === "SUCCEEDED") {
      logger.info(
        {
          scanId: scan.id,
          resourceId: scan.resourceId,
          issuesFound: outcome.issuesFound,
          durationMs,
        },
        "Scan succeeded"
      );
      return;
    }

    logger.info(
      {
        scanId: scan.id,
        resourceId: scan.resourceId,
        failureReason: outcome.failureReason,
        durationMs,
      },
      "Scan failed"
    );
  };

  const executeScan = async (scan: ClaimedScan): Promise<void> => {
    const startedAt = Date.now();
    logger.info({ scanId: scan.id, resourceId: scan.resourceId }, "Scan started");

    try {
      const outcome = await deps.simulateScan(config.simulation);
      await completeScan(scan, outcome);
      logScanOutcome(scan, outcome, Date.now() - startedAt);
    } catch (error) {
      logger.error(
        { err: error, scanId: scan.id, resourceId: scan.resourceId },
        "Unexpected error while running scan"
      );
      await recordUnexpectedFailure(scan);
    } finally {
      active.delete(scan.id);
      if (mayHavePending) {
        requestSchedule();
      }
    }
  };

  const claimAndStart = async (): Promise<void> => {
    const capacity = config.maxConcurrentScans - active.size;
    if (capacity <= 0 || stopping) {
      return;
    }

    mayHavePending = false;
    let claimed: ClaimedScan[];
    try {
      logger.debug({ capacity }, "Claiming pending scans");
      claimed = await runScanOperation("Claiming pending scans", () =>
        deps.claimPendingScans(capacity)
      );
    } catch (error) {
      mayHavePending = true;
      throw error;
    }

    if (claimed.length >= capacity) {
      mayHavePending = true;
    }
    logger.debug({ capacity, claimed: claimed.length }, "Claimed pending scans");

    for (const scan of claimed) {
      active.add(scan.id);
      track(executeScan(scan));
    }
  };

  const runSchedulingCycles = async (): Promise<void> => {
    try {
      do {
        rescheduleRequested = false;
        await claimAndStart();
      } while (rescheduleRequested && !stopping);
    } catch (error) {
      logger.error({ err: error }, "Could not claim pending scans; waiting for the next trigger");
    } finally {
      scheduling = false;
    }
  };

  const drainInFlight = async (): Promise<void> => {
    while (inFlight.size > 0) {
      await Promise.allSettled([...inFlight]);
    }
  };

  const requestSchedule = (): void => {
    if (!started || stopping) {
      return;
    }
    if (scheduling) {
      rescheduleRequested = true;
      return;
    }
    scheduling = true;
    track(runSchedulingCycles());
  };

  return {
    start() {
      if (started) {
        return;
      }
      started = true;
      unsubscribe = deps.subscribe(() => {
        mayHavePending = true;
        requestSchedule();
      });
      mayHavePending = true;
      requestSchedule();
    },

    stop() {
      if (stopPromise === null) {
        stopping = true;
        unsubscribe?.();
        unsubscribe = null;
        logger.info({ activeScans: active.size }, "Scan runner stopping");
        stopPromise = drainInFlight();
      }
      return stopPromise;
    },
  };
};

export const scanRunner = createScanRunner({
  config: scanRunnerConfig,
  ...withScanUpdatePublishing(
    { claimPendingScans, markScanSucceeded, markScanFailed },
    publishScanUpdated
  ),
  simulateScan,
  sleep: (ms) => delay(ms),
  subscribe: onScansPending,
  logger: appLogger.child({ component: "scan-runner" }),
});
