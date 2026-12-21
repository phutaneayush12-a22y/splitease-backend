import { Router } from "express";
import { expenseController } from "./expense.controller.js";

export const expenseRouter = Router({ mergeParams: true });
expenseRouter.post("/", expenseController.create);
expenseRouter.get("/", expenseController.list);
expenseRouter.patch("/:expenseId", expenseController.update);
expenseRouter.delete("/:expenseId", expenseController.remove);
