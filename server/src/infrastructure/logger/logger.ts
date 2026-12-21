import pino from "pino";
import { env } from "../../config/env";

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    censor: "[Redacted]",
    paths: [
      "password",
      "token",
      "accessToken",
      "refreshToken",
      "authorization",
      "cookie",
      "req.headers.authorization",
      "req.headers.cookie",
      'req.headers["set-cookie"]',
      'res.headers["set-cookie"]',
      "*.password",
      "*.token",
      "*.accessToken",
      "*.refreshToken",
      "*.authorization",
      "*.cookie",
    ],
  },
});
