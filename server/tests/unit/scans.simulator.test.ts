import { describe, expect, it, vi } from "vitest";
import { SIMULATED_FAILURE_REASON, simulateScan } from "../../src/modules/scans/scans.simulator";
import type { ScanSimulationConfig } from "../../src/modules/scans/scans.types";

const config: ScanSimulationConfig = {
  minDurationMs: 5_000,
  maxDurationMs: 15_000,
  failureProbability: 0.15,
  maxIssuesFound: 10,
};

const deps = (values: number[]) => {
  const queue = [...values];
  return {
    random: vi.fn(() => queue.shift() ?? 0),
    sleep: vi.fn(() => Promise.resolve()),
  };
};

describe("simulateScan", () => {
  it("waits for a duration within the configured range", async () => {
    const lowest = deps([0, 0.5, 0]);
    const highest = deps([0.999999, 0.5, 0]);

    await simulateScan(config, lowest);
    await simulateScan(config, highest);

    expect(lowest.sleep).toHaveBeenCalledWith(5_000);
    expect(highest.sleep).toHaveBeenCalledWith(15_000);
  });

  it("fails when the failure roll is below the failure probability", async () => {
    const outcome = await simulateScan(config, deps([0.5, 0.149]));

    expect(outcome).toEqual({ status: "FAILED", failureReason: SIMULATED_FAILURE_REASON });
  });

  it("succeeds with an integer issue count between 0 and the maximum", async () => {
    const none = await simulateScan(config, deps([0.5, 0.15, 0]));
    const most = await simulateScan(config, deps([0.5, 0.99, 0.999999]));

    expect(none).toEqual({ status: "SUCCEEDED", issuesFound: 0 });
    expect(most).toEqual({ status: "SUCCEEDED", issuesFound: 10 });
  });
});
