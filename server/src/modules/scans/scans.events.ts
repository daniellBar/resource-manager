import { EventEmitter } from "node:events";
import { logger as appLogger } from "../../infrastructure/logger/logger";
import type { ScanUpdate } from "./scans.types";

const PENDING_SCANS_EVENT = "pending-scans";
const SCAN_UPDATED_EVENT = "scan-updated";

const logger = appLogger.child({ component: "scan-events" });

const emitter = new EventEmitter();

export const notifyScansPending = (): void => {
  emitter.emit(PENDING_SCANS_EVENT);
};

export const onScansPending = (listener: () => void): (() => void) => {
  emitter.on(PENDING_SCANS_EVENT, listener);
  return () => {
    emitter.off(PENDING_SCANS_EVENT, listener);
  };
};

export const publishScanUpdated = (update: ScanUpdate): void => {
  emitter.emit(SCAN_UPDATED_EVENT, update);
};

export const onScanUpdated = (listener: (update: ScanUpdate) => void): (() => void) => {
  const safeListener = (update: ScanUpdate): void => {
    try {
      listener(update);
    } catch (error) {
      logger.error({ err: error, scanId: update.scanId }, "Scan update listener failed");
    }
  };

  emitter.on(SCAN_UPDATED_EVENT, safeListener);
  return () => {
    emitter.off(SCAN_UPDATED_EVENT, safeListener);
  };
};
