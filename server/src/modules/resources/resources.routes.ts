import { Router } from "express";
import { getResourceHandler, listResourcesHandler } from "./resources.controller";

export const resourcesRouter: Router = Router();

resourcesRouter.get("/", listResourcesHandler);
resourcesRouter.get("/:id", getResourceHandler);
