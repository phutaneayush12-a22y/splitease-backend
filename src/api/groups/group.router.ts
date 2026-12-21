import { Router } from "express";
import { groupController } from "./group.controller.js";

export const groupRouter = Router();
groupRouter.post("/", groupController.create);
groupRouter.get("/", groupController.list);
groupRouter.get("/:groupId", groupController.details);
groupRouter.post("/:groupId/members", groupController.addMember);
