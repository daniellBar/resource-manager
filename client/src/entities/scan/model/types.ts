export const SCAN_STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "SUCCEEDED",
  "FAILED",
] as const;
export type ScanStatus = (typeof SCAN_STATUSES)[number];

export const ACTIVE_SCAN_STATUSES: readonly ScanStatus[] = [
  "PENDING",
  "IN_PROGRESS",
];

export const SCAN_SKIP_REASONS = [
  "RESOURCE_NOT_FOUND",
  "SCAN_ALREADY_ACTIVE",
] as const;
export type ScanSkipReason = (typeof SCAN_SKIP_REASONS)[number];
