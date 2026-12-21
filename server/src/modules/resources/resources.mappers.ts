import type { Prisma } from "@prisma/client";
import { toNullableIsoString } from "../../infrastructure/database/database-dates";
import type { ScanStatus } from "../scans/scans.types";
import type { Resource } from "./resources.types";

const latestScanSelect = {
  select: { status: true },
  orderBy: { createdAt: "desc" as const },
  take: 1,
};

export const resourceSelect = {
  id: true,
  name: true,
  type: true,
  provider: true,
  region: true,
  environment: true,
  criticality: true,
  tags: true,
  owner: true,
  openIssues: true,
  lastScannedAt: true,
  scanRevision: true,
  scans: latestScanSelect,
} satisfies Prisma.ResourceSelect;

export type PrismaResourceRow = Prisma.ResourceGetPayload<{ select: typeof resourceSelect }>;

export type SqlResourceRow = Omit<Resource, "lastScannedAt"> & {
  lastScannedAt: Date | null;
};

type ResourceRowFields = Omit<Resource, "scanStatus" | "lastScannedAt"> & {
  lastScannedAt: Date | null;
};

const toResourceFields = (row: ResourceRowFields): Omit<Resource, "scanStatus"> => {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    provider: row.provider,
    region: row.region,
    environment: row.environment,
    criticality: row.criticality,
    tags: row.tags,
    owner: row.owner,
    openIssues: row.openIssues,
    lastScannedAt: toNullableIsoString(row.lastScannedAt),
    scanRevision: row.scanRevision,
  };
};

export const toResource = (row: PrismaResourceRow): Resource => {
  const latestScanStatus: ScanStatus | null = row.scans[0]?.status ?? null;

  return {
    ...toResourceFields(row),
    scanStatus: latestScanStatus,
  };
};

export const toResourceFromSqlRow = (row: SqlResourceRow): Resource => {
  return {
    ...toResourceFields(row),
    scanStatus: row.scanStatus,
  };
};
