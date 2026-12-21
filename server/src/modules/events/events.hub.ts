import type { Logger } from "pino";
import { logger as appLogger } from "../../infrastructure/logger/logger";
import { eventStreamConfig } from "./events.config";
import type { EventHub, EventHubConfig, EventStreamClient } from "./events.types";

const HEARTBEAT_FRAME = ": heartbeat\n\n";

export const createEventHub = (
  config: EventHubConfig,
  logger: Logger = appLogger.child({ component: "event-hub" })
): EventHub => {
  const clients = new Set<EventStreamClient>();
  let heartbeatTimer: NodeJS.Timeout | null = null;

  const stopHeartbeat = (): void => {
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const removeClient = (client: EventStreamClient): void => {
    if (!clients.delete(client)) {
      return;
    }
    if (clients.size === 0) {
      stopHeartbeat();
    }
    logger.debug({ clients: clients.size }, "Event stream client removed");
  };

  const dropClient = (client: EventStreamClient, reason: string): void => {
    removeClient(client);
    logger.warn({ reason, clients: clients.size }, "Event stream client dropped");
    try {
      client.destroy();
    } catch {
      return;
    }
  };

  const send = (client: EventStreamClient, frame: string): void => {
    if (client.destroyed || client.writableEnded) {
      removeClient(client);
      return;
    }
    if (client.writableLength > config.maxBufferedBytes) {
      dropClient(client, "slow consumer");
      return;
    }
    try {
      client.write(frame);
    } catch {
      dropClient(client, "write failure");
    }
  };

  const sendToAll = (frame: string): void => {
    for (const client of [...clients]) {
      send(client, frame);
    }
  };

  const startHeartbeat = (): void => {
    if (heartbeatTimer !== null) {
      return;
    }
    heartbeatTimer = setInterval(() => {
      sendToAll(HEARTBEAT_FRAME);
    }, config.heartbeatIntervalMs);
    heartbeatTimer.unref();
  };

  return {
    addClient: (client) => {
      clients.add(client);
      startHeartbeat();
      const remove = (): void => {
        removeClient(client);
      };
      client.once("close", remove);
      logger.debug({ clients: clients.size }, "Event stream client added");
      return remove;
    },
    broadcast: (event, data) => {
      if (clients.size === 0) {
        return;
      }
      sendToAll(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    },
    closeAll: () => {
      const closing = [...clients];
      clients.clear();
      stopHeartbeat();
      for (const client of closing) {
        try {
          client.end();
        } catch {
          client.destroy();
        }
      }
      logger.info({ closed: closing.length }, "Event stream clients closed");
    },
    clientCount: () => clients.size,
  };
};

export const eventHub: EventHub = createEventHub(eventStreamConfig);
