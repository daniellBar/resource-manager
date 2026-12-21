import { disconnectDatabase } from "./infrastructure/database/prisma";
import { logger } from "./infrastructure/logger/logger";
import { listenHttpServer } from "./lifecycle/http-server";
import { shutdown } from "./lifecycle/shutdown";
import { startServer } from "./lifecycle/startup";
import { connectScanEventsToClients } from "./modules/events/events.service";
import { scanRunner } from "./modules/scans/scans.runner";
import { recoverInterruptedScans } from "./modules/scans/scans.service";

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("unhandledRejection", (reason) => {
  logger.error({ reason }, "Unhandled promise rejection");
});

process.on("uncaughtException", (err) => {
  logger.error({ err }, "Uncaught exception");
  process.exit(1);
});

connectScanEventsToClients();

startServer({
  recoverInterruptedScans,
  listen: listenHttpServer,
  startScanRunner: () => {
    scanRunner.start();
  },
}).catch((err: unknown) => {
  logger.error({ err }, "Server startup failed");
  void disconnectDatabase()
    .catch(() => undefined)
    .finally(() => {
      process.exit(1);
    });
});
