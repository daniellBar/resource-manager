import { onScanUpdated } from "../scans/scans.events";
import { eventHub } from "./events.hub";
import { SCAN_UPDATED_EVENT } from "./events.types";
import type { EventHub } from "./events.types";

export const connectScanEventsToClients = (hub: EventHub = eventHub): (() => void) => {
  return onScanUpdated((update) => {
    hub.broadcast(SCAN_UPDATED_EVENT, update);
  });
};
