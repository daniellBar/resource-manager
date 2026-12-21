import type { Prisma } from "@prisma/client";
import { toNullableIsoString } from "../../infrastructure/database/database-dates";
import type { Scan, ScanStatus, ScanUpdate } from "./scans.types";

export const scanSelect = {
  id: true,
  resourceId: true,
  status: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
  issuesFound: true,
  failureReason: true,
} satisfies Prisma.ScanSelect;

export type ScanRow = Prisma.ScanGetPayload<{ select: typeof scanSelect }>;

export interface ScanUpdateFields {
  scanId: string;
  resourceId: string;
  status: ScanStatus;
  openIssues: number;
  lastScannedAt: Date | null;
  scanRevision: number;
  updatedAt: Date;
}

export const toScan = (row: ScanRow): Scan => {
  return {
    id: row.id,
    resourceId: row.resourceId,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    startedAt: toNullableIsoString(row.startedAt),
    completedAt: toNullableIsoString(row.completedAt),
    issuesFound: row.issuesFound,
    failureReason: row.failureReason,
  };
};

export const toScanUpdate = (fields: ScanUpdateFields): ScanUpdate => {
  return {
    scanId: fields.scanId,
    resourceId: fields.resourceId,
    status: fields.status,
    openIssues: fields.openIssues,
    lastScannedAt: toNullableIsoString(fields.lastScannedAt),
    scanRevision: fields.scanRevision,
    updatedAt: fields.updatedAt.toISOString(),
  };
};
