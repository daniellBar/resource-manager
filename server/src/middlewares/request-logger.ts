import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import pinoHttp from "pino-http";
import { isTest } from "../config/env";
import { logger } from "../infrastructure/logger/logger";

export const requestLogger = pinoHttp({
  logger,
  autoLogging: !isTest,
  genReqId(_req: IncomingMessage, res: ServerResponse): string {
    const requestId = randomUUID();
    res.setHeader("X-Request-Id", requestId);
    return requestId;
  },
  customProps(req) {
    return { requestId: req.id };
  },
  serializers: {
    req(req: IncomingMessage & { id?: string | number }) {
      const rawUrl = req.url ?? "";
      return {
        id: req.id,
        method: req.method,
        url: rawUrl.split("?")[0],
      };
    },
    res(res: ServerResponse) {
      return { statusCode: res.statusCode };
    },
  },
});
