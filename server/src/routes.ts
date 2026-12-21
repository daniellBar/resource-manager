import { Router } from "express";
import { eventsRouter } from "./modules/events/events.routes";
import { resourcesRouter } from "./modules/resources/resources.routes";
import { resourceScansRouter, scansRouter } from "./modules/scans/scans.routes";

export const apiRouter: Router = Router();

apiRouter.use("/events", eventsRouter);
apiRouter.use("/resources", resourceScansRouter);
apiRouter.use("/resources", resourcesRouter);
apiRouter.use("/scans", scansRouter);
