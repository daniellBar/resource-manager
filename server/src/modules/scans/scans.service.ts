import { NotFoundError } from "../../errors/app-error";
import {
  isPrismaForeignKeyError,
  isPrismaUniqueConstraintError,
} from "../../infrastructure/database/database-errors";
import { logger as appLogger } from "../../infrastructure/logger/logger";
import { findExistingResourceIds, resourceExists } from "../resources/resources.repository";
import { failInterruptedScans } from "./scans.execution";
import { notifyScansPending, publishScanUpdated } from "./scans.events";
import {
  createPendingScan,
  findActiveScanResourceIds,
  findScanById,
  findScansByResourceId,
} from "./scans.repository";
import type {
  AcceptedScan,
  InitiateScansInput,
  InitiateScansResult,
  Scan,
  SkippedScan,
} from "./scans.types";

export const INTERRUPTED_SCAN_FAILURE_REASON = "Scan interrupted by a server restart";

const logger = appLogger.child({ component: "scan-recovery" });

export const recoverInterruptedScans = async (): Promise<number> => {
  const recovered = await failInterruptedScans(INTERRUPTED_SCAN_FAILURE_REASON);
  logger.info({ recovered }, "Interrupted scan recovery finished");
  return recovered;
};

const isSkippedScan = (result: AcceptedScan | SkippedScan): result is SkippedScan => {
  return "reason" in result;
};

const tryCreatePendingScan = async (resourceId: string): Promise<AcceptedScan | SkippedScan> => {
  try {
    const update = await createPendingScan(resourceId);
    publishScanUpdated(update);
    return { ...update, status: "PENDING" };
  } catch (error) {
    if (isPrismaUniqueConstraintError(error)) {
      return { resourceId, reason: "SCAN_ALREADY_ACTIVE" };
    }
    if (isPrismaForeignKeyError(error)) {
      return { resourceId, reason: "RESOURCE_NOT_FOUND" };
    }
    throw error;
  }
};

export const initiateScans = async (input: InitiateScansInput): Promise<InitiateScansResult> => {
  const resourceIds = input.resourceIds;
  const existingIds = new Set(await findExistingResourceIds(resourceIds));
  const candidateIds = resourceIds.filter((id) => existingIds.has(id));
  const activeIds = new Set(await findActiveScanResourceIds(candidateIds));

  const accepted: AcceptedScan[] = [];
  const skipped: SkippedScan[] = [];

  try {
    for (const resourceId of resourceIds) {
      if (!existingIds.has(resourceId)) {
        skipped.push({ resourceId, reason: "RESOURCE_NOT_FOUND" });
        continue;
      }

      if (activeIds.has(resourceId)) {
        skipped.push({ resourceId, reason: "SCAN_ALREADY_ACTIVE" });
        continue;
      }

      const result = await tryCreatePendingScan(resourceId);
      if (isSkippedScan(result)) {
        skipped.push(result);
        continue;
      }
      accepted.push(result);
    }
  } finally {
    if (accepted.length > 0) {
      notifyScansPending();
    }
  }

  return { accepted, skipped };
};

export const getScan = async (id: string): Promise<Scan> => {
  const scan = await findScanById(id);
  if (scan === null) {
    throw new NotFoundError("Scan not found");
  }
  return scan;
};

export const listResourceScans = async (resourceId: string): Promise<Scan[]> => {
  if (!(await resourceExists(resourceId))) {
    throw new NotFoundError("Resource not found");
  }
  return findScansByResourceId(resourceId);
};
