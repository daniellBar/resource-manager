import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { env } from "../config/env";
import { AppError } from "../errors/app-error";
import { logger } from "../infrastructure/logger/logger";

interface ErrorResponse {
  statusCode: number;
  message: string;
  details?: unknown;
  isOperational: boolean;
}

interface ErrorResponseBody {
  error: {
    message: string;
    statusCode: number;
    details?: unknown;
  };
}

const toErrorResponse = (err: unknown): ErrorResponse => {
  if (err instanceof ZodError) {
    return {
      statusCode: 400,
      message: "Validation failed",
      details: err.flatten(),
      isOperational: true,
    };
  }

  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      message: err.message,
      isOperational: err.isOperational,
    };
  }

  if (err instanceof Error) {
    return {
      statusCode: 500,
      message: env.NODE_ENV === "production" ? "Internal Server Error" : err.message,
      isOperational: false,
    };
  }

  return {
    statusCode: 500,
    message: "Internal Server Error",
    isOperational: false,
  };
};

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const { statusCode, message, details, isOperational } = toErrorResponse(err);
  const log = req.log ?? logger;
  const logPayload = { err, statusCode, path: req.originalUrl };

  if (statusCode >= 500 || !isOperational) {
    log.error(logPayload, message);
  } else {
    log.warn(logPayload, message);
  }

  const body: ErrorResponseBody = {
    error: {
      message,
      statusCode,
      ...(details !== undefined ? { details } : {}),
    },
  };

  res.status(statusCode).json(body);
};
