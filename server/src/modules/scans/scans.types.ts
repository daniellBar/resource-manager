export const SCAN_STATUSES = ["PENDING", "IN_PROGRESS", "SUCCEEDED", "FAILED"] as const;
export type ScanStatus = (typeof SCAN_STATUSES)[number];

export type ScanSkipReason = "RESOURCE_NOT_FOUND" | "SCAN_ALREADY_ACTIVE";

export interface Scan {
  id: string;
  resourceId: string;
  status: ScanStatus;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  issuesFound: number | null;
  failureReason: string | null;
}

export interface ClaimedScan {
  id: string;
  resourceId: string;
}

export interface ScanUpdate {
  scanId: string;
  resourceId: string;
  status: ScanStatus;
  openIssues: number;
  lastScannedAt: string | null;
  scanRevision: number;
  updatedAt: string;
}

export interface ClaimedScanUpdate extends ClaimedScan {
  update: ScanUpdate;
}

export type ScanOutcome =
  { status: "SUCCEEDED"; issuesFound: number } | { status: "FAILED"; failureReason: string };

export interface ScanSimulationConfig {
  minDurationMs: number;
  maxDurationMs: number;
  failureProbability: number;
  maxIssuesFound: number;
}

export interface ScanRetryConfig {
  maxAttempts: number;
  initialDelayMs: number;
  backoffFactor: number;
}

export interface ScanRunnerConfig {
  maxConcurrentScans: number;
  retry: ScanRetryConfig;
  simulation: ScanSimulationConfig;
}

export interface InitiateScansInput {
  resourceIds: string[];
}

export interface AcceptedScan {
  resourceId: string;
  scanId: string;
  status: "PENDING";
  openIssues: number;
  lastScannedAt: string | null;
  scanRevision: number;
  updatedAt: string;
}

export interface SkippedScan {
  resourceId: string;
  reason: ScanSkipReason;
}

export interface InitiateScansResult {
  accepted: AcceptedScan[];
  skipped: SkippedScan[];
}
