import { ScanSkipReason } from "../model/types";

export interface InitiateScansRequest {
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

export interface InitiateScansResponse {
  accepted: AcceptedScan[];
  skipped: SkippedScan[];
}
