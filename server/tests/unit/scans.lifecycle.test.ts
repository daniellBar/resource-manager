import { describe, expect, it } from "vitest";
import {
  ACTIVE_SCAN_STATUSES,
  assertScanTransition,
  canTransitionScan,
  InvalidScanTransitionError,
  isActiveScanStatus,
  isTerminalScanStatus,
} from "../../src/modules/scans/scans.lifecycle";
import { SCAN_STATUSES } from "../../src/modules/scans/scans.types";

const VALID_TRANSITIONS = [
  ["PENDING", "IN_PROGRESS"],
  ["IN_PROGRESS", "SUCCEEDED"],
  ["IN_PROGRESS", "FAILED"],
] as const;

describe("scan lifecycle", () => {
  it("allows exactly the documented transitions", () => {
    for (const from of SCAN_STATUSES) {
      for (const to of SCAN_STATUSES) {
        const expected = VALID_TRANSITIONS.some(([f, t]) => f === from && t === to);
        expect(canTransitionScan(from, to), `${from} -> ${to}`).toBe(expected);
      }
    }
  });

  it("treats SUCCEEDED and FAILED as terminal", () => {
    expect(isTerminalScanStatus("SUCCEEDED")).toBe(true);
    expect(isTerminalScanStatus("FAILED")).toBe(true);
    expect(isTerminalScanStatus("PENDING")).toBe(false);
    expect(isTerminalScanStatus("IN_PROGRESS")).toBe(false);
  });

  it("does not allow a failed scan to be retried in place", () => {
    expect(canTransitionScan("FAILED", "PENDING")).toBe(false);
    expect(canTransitionScan("FAILED", "IN_PROGRESS")).toBe(false);
  });

  it("marks only PENDING and IN_PROGRESS as active", () => {
    expect([...ACTIVE_SCAN_STATUSES]).toEqual(["PENDING", "IN_PROGRESS"]);
    expect(isActiveScanStatus("PENDING")).toBe(true);
    expect(isActiveScanStatus("IN_PROGRESS")).toBe(true);
    expect(isActiveScanStatus("SUCCEEDED")).toBe(false);
    expect(isActiveScanStatus("FAILED")).toBe(false);
  });

  it("throws a 409 for an invalid transition", () => {
    expect(() => assertScanTransition("PENDING", "SUCCEEDED")).toThrow(InvalidScanTransitionError);
    expect(() => assertScanTransition("SUCCEEDED", "FAILED")).toThrow(
      "Invalid scan status transition: SUCCEEDED -> FAILED"
    );
    expect(() => assertScanTransition("PENDING", "IN_PROGRESS")).not.toThrow();
  });
});
