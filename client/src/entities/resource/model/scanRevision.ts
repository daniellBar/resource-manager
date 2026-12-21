import { Resource, ResourceScanState } from "./types";

export const isNewerScanState = (
  candidate: ResourceScanState,
  current: ResourceScanState,
) => candidate.scanRevision > current.scanRevision;

export const applyNewerScanState = (
  resource: Resource,
  scanState: ResourceScanState,
): Resource => {
  if (!isNewerScanState(scanState, resource)) {
    return resource;
  }
  return {
    ...resource,
    scanStatus: scanState.scanStatus,
    openIssues: scanState.openIssues,
    lastScannedAt: scanState.lastScannedAt,
    scanRevision: scanState.scanRevision,
  };
};
