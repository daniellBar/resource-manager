import type { ServerResponse } from "node:http";

export const SCAN_UPDATED_EVENT = "scan.updated";

export type EventStreamClient = Pick<
  ServerResponse,
  "write" | "end" | "destroy" | "once" | "writableLength" | "writableEnded" | "destroyed"
>;

export interface EventHubConfig {
  heartbeatIntervalMs: number;
  maxBufferedBytes: number;
}

export interface EventHub {
  addClient: (client: EventStreamClient) => () => void;
  broadcast: (event: string, data: unknown) => void;
  closeAll: () => void;
  clientCount: () => number;
}
