import { env } from "@/config/env";
import { createEventStream } from "./eventStream";

const EVENTS_PATH = "/api/v1/events";

export const apiEventStream = createEventStream(
  `${env.apiBaseUrl}${EVENTS_PATH}`,
);
