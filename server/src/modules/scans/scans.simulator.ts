import { setTimeout as delay } from "node:timers/promises";
import type { ScanOutcome, ScanSimulationConfig } from "./scans.types";

export const SIMULATED_FAILURE_REASON = "Simulated scan failure";

export interface ScanSimulatorDeps {
  random: () => number;
  sleep: (ms: number) => Promise<void>;
}

const defaultDeps: ScanSimulatorDeps = {
  random: Math.random,
  sleep: (ms) => delay(ms),
};

const randomInt = (random: () => number, min: number, max: number): number => {
  return min + Math.floor(random() * (max - min + 1));
};

export const simulateScan = async (
  config: ScanSimulationConfig,
  deps: ScanSimulatorDeps = defaultDeps
): Promise<ScanOutcome> => {
  await deps.sleep(randomInt(deps.random, config.minDurationMs, config.maxDurationMs));

  if (deps.random() < config.failureProbability) {
    return { status: "FAILED", failureReason: SIMULATED_FAILURE_REASON };
  }

  return { status: "SUCCEEDED", issuesFound: randomInt(deps.random, 0, config.maxIssuesFound) };
};
