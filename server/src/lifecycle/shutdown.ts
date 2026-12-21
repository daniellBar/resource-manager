import { disconnectDatabase } from "../infrastructure/database/prisma";
import { logger } from "../infrastructure/logger/logger";
import { eventHub } from "../modules/events/events.hub";
import { scanRunner } from "../modules/scans/scans.runner";
import { closeHttpServer } from "./http-server";

const SHUTDOWN_TIMEOUT_MS = 10_000;

export const startForceShutdownTimer = (): NodeJS.Timeout => {
  const forceTimer = setTimeout(() => {
    logger.error("Forced shutdown after timeout, some connections or scans may not have finished.");
    void disconnectDatabase().finally(() => {
      process.exit(1);
    });
  }, SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();
  return forceTimer;
};

export const stopScans = (): Promise<void> => {
  return scanRunner.stop();
};

export const disconnectDatabaseSafely = async (): Promise<void> => {
  try {
    await disconnectDatabase();
  } catch (disconnectError: unknown) {
    logger.error(
      { name: disconnectError instanceof Error ? disconnectError.name : "Error" },
      "Error while closing the database connection"
    );
  }
};

export const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
  logger.info(`Received ${signal}, shutting down gracefully...`);

  const forceTimer = startForceShutdownTimer();
  const scansStopped = stopScans();
  const httpClosed = closeHttpServer();

  void scansStopped
    .catch(() => undefined)
    .then(() => {
      eventHub.closeAll();
    });

  const [httpResult] = await Promise.allSettled([httpClosed, scansStopped]);
  clearTimeout(forceTimer);
  await disconnectDatabaseSafely();

  if (httpResult.status === "rejected") {
    logger.error({ err: httpResult.reason }, "Error while closing HTTP server");
    process.exit(1);
  }

  logger.info("HTTP server closed and scans finished. Exiting.");
  process.exit(0);
};
