import type { ScanStatus } from "../scans/scans.types";

export const PROVIDERS = ["aws", "gcp", "azure"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const ENVIRONMENTS = ["production", "staging", "development"] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

export const CRITICALITIES = ["low", "medium", "high", "critical"] as const;
export type Criticality = (typeof CRITICALITIES)[number];

export const SORT_FIELDS = [
  "name",
  "type",
  "provider",
  "region",
  "environment",
  "criticality",
  "owner",
  "openIssues",
] as const;
export type SortField = (typeof SORT_FIELDS)[number];

export const SORT_ORDERS = ["asc", "desc"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export interface Resource {
  id: string;
  name: string;
  type: string;
  provider: Provider;
  region: string;
  environment: Environment;
  criticality: Criticality;
  tags: string[];
  owner: string;
  openIssues: number;
  scanStatus: ScanStatus | null;
  lastScannedAt: string | null;
  scanRevision: number;
}

export interface ListResourcesQuery {
  search: string;
  provider?: Provider;
  environment?: Environment;
  criticality?: Criticality;
  ids?: string[];
  sortBy?: SortField;
  sortOrder: SortOrder;
  page: number;
  pageSize: number;
}

export interface ResourceList {
  items: Resource[];
  total: number;
}
