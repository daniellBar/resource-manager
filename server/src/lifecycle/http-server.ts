import type { Server } from "node:http";
import { createApp } from "../app";
import { env } from "../config/env";
import { logger } from "../infrastructure/logger/logger";

let httpServer: Server | null = null;

export const listenHttpServer = (): Promise<Server> => {
  return new Promise((resolve, reject) => {
    const server = createApp().listen(env.PORT, () => {
      logger.info(`Server listening on port ${env.PORT} [${env.NODE_ENV}]`);
      httpServer = server;
      resolve(server);
    });
    server.once("error", reject);
  });
};

export const closeHttpServer = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (httpServer === null) {
      resolve();
      return;
    }

    httpServer.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
};
