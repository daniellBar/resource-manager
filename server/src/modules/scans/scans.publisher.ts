import type { ClaimedScan, ClaimedScanUpdate, ScanUpdate } from "./scans.types";

export interface ScanPersistence {
  claimPendingScans: (limit: number) => Promise<ClaimedScanUpdate[]>;
  markScanSucceeded: (
    scanId: string,
    resourceId: string,
    issuesFound: number
  ) => Promise<ScanUpdate>;
  markScanFailed: (scanId: string, failureReason: string) => Promise<ScanUpdate>;
}

export interface PublishingScanStore {
  claimPendingScans: (limit: number) => Promise<ClaimedScan[]>;
  markScanSucceeded: (scanId: string, resourceId: string, issuesFound: number) => Promise<void>;
  markScanFailed: (scanId: string, failureReason: string) => Promise<void>;
}

export const withScanUpdatePublishing = (
  persistence: ScanPersistence,
  publish: (update: ScanUpdate) => void
): PublishingScanStore => {
  return {
    claimPendingScans: async (limit) => {
      const claimed = await persistence.claimPendingScans(limit);
      for (const { update } of claimed) {
        publish(update);
      }
      return claimed.map(({ id, resourceId }) => ({ id, resourceId }));
    },
    markScanSucceeded: async (scanId, resourceId, issuesFound) => {
      publish(await persistence.markScanSucceeded(scanId, resourceId, issuesFound));
    },
    markScanFailed: async (scanId, failureReason) => {
      publish(await persistence.markScanFailed(scanId, failureReason));
    },
  };
};
