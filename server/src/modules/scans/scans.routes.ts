import { Router } from "express";
import { getScanHandler, initiateScansHandler, listResourceScansHandler } from "./scans.controller";

export const scansRouter: Router = Router();

scansRouter.post("/", initiateScansHandler);
scansRouter.get("/:id", getScanHandler);

export const resourceScansRouter: Router = Router();

resourceScansRouter.get("/:id/scans", listResourceScansHandler);
