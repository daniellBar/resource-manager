import { Router } from "express";
import { streamEventsHandler } from "./events.controller";

export const eventsRouter: Router = Router();

eventsRouter.get("/", streamEventsHandler);
