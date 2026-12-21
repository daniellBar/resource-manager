import type { Request, RequestHandler, Response } from "express";
import { eventStreamConfig } from "./events.config";
import { eventHub } from "./events.hub";

export const streamEventsHandler: RequestHandler = (req: Request, res: Response): void => {
  req.socket.setKeepAlive(true);
  req.socket.setNoDelay(true);
  req.socket.setTimeout(0);

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write(`retry: ${eventStreamConfig.retryDelayMs}\n\n`);
  res.flushHeaders();

  eventHub.addClient(res);
};
