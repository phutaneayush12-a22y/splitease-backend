import { Router } from "express";
import { settlementController } from "./settlement.controller.js";

export const settlementRouter = Router({ mergeParams: true });
settlementRouter.post("/", settlementController.record);
settlementRouter.get("/", settlementController.list);
