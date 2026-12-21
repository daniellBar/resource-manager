import { Resource } from "@/entities/resource/model/types";
import { ACTIVE_SCAN_STATUSES, ScanStatus } from "./types";

export const isScanActive = (status: ScanStatus | null) =>
  status !== null && ACTIVE_SCAN_STATUSES.includes(status);

export const getScannableResourceIds = (resources: Resource[]) =>
  resources
    .filter((resource) => !isScanActive(resource.scanStatus))
    .map((resource) => resource.id);
