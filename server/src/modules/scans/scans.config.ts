import { env } from "../../config/env";
import type { ScanRunnerConfig } from "./scans.types";

export const scanRunnerConfig: ScanRunnerConfig = {
  maxConcurrentScans: env.SCAN_MAX_CONCURRENCY,
  retry: {
    maxAttempts: 3,
    initialDelayMs: 500,
    backoffFactor: 2,
  },
  simulation: {
    minDurationMs: 5_000,
    maxDurationMs: 15_000,
    failureProbability: 0.15,
    maxIssuesFound: 10,
  },
};
