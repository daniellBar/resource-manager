import { ScanStatus } from "@/entities/scan/model/types";

export const PROVIDERS = ["aws", "gcp", "azure"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const ENVIRONMENTS = ["production", "staging", "development"] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

export const CRITICALITIES = ["low", "medium", "high", "critical"] as const;
export type Criticality = (typeof CRITICALITIES)[number];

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

export type ResourceScanState = Pick<
  Resource,
  "scanStatus" | "openIssues" | "lastScannedAt" | "scanRevision"
>;
