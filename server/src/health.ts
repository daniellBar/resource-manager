import type { Request, Response } from "express";

interface HealthPayload {
  status: "ok";
}

export const getHealthHandler = (_req: Request, res: Response<HealthPayload>): void => {
  res.status(200).json({ status: "ok" });
};
