import { AppError } from "../../errors/app-error";
import type { ScanStatus } from "./scans.types";

const SCAN_TRANSITIONS: Readonly<Record<ScanStatus, readonly ScanStatus[]>> = {
  PENDING: ["IN_PROGRESS"],
  IN_PROGRESS: ["SUCCEEDED", "FAILED"],
  SUCCEEDED: [],
  FAILED: [],
};

export const ACTIVE_SCAN_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
] as const satisfies readonly ScanStatus[];

export const isActiveScanStatus = (status: ScanStatus): boolean => {
  return (ACTIVE_SCAN_STATUSES as readonly ScanStatus[]).includes(status);
};

export const isTerminalScanStatus = (status: ScanStatus): boolean => {
  return SCAN_TRANSITIONS[status].length === 0;
};

export const canTransitionScan = (from: ScanStatus, to: ScanStatus): boolean => {
  if (isTerminalScanStatus(from)) {
    return false;
  }
  return SCAN_TRANSITIONS[from].includes(to);
};

export class InvalidScanTransitionError extends AppError {
  constructor(from: ScanStatus, to: ScanStatus) {
    super(`Invalid scan status transition: ${from} -> ${to}`, 409);
    this.name = "InvalidScanTransitionError";
  }
}

export const assertScanTransition = (from: ScanStatus, to: ScanStatus): void => {
  if (!canTransitionScan(from, to)) {
    throw new InvalidScanTransitionError(from, to);
  }
};
