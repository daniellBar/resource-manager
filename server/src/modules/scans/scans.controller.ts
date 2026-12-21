import type { Request, Response } from "express";
import { resourceIdParamsSchema } from "../resources/resources.schema";
import { initiateScansBodySchema, scanIdParamsSchema } from "./scans.schema";
import { getScan, initiateScans, listResourceScans } from "./scans.service";

export const initiateScansHandler = async (req: Request, res: Response): Promise<void> => {
  const body = initiateScansBodySchema.parse(req.body);
  const result = await initiateScans(body);

  if (result.accepted.length === 0) {
    res.status(409).json(result);
    return;
  }

  res.status(202).json(result);
};

export const getScanHandler = async (req: Request, res: Response): Promise<void> => {
  const { id } = scanIdParamsSchema.parse(req.params);
  const scan = await getScan(id);

  res.status(200).json({ data: scan });
};

export const listResourceScansHandler = async (req: Request, res: Response): Promise<void> => {
  const { id } = resourceIdParamsSchema.parse(req.params);
  const scans = await listResourceScans(id);

  res.status(200).json({ data: scans });
};
