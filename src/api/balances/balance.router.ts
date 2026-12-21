import { Router } from "express";
import { balances } from "./balance.controller.js";

export const balanceRouter = Router({ mergeParams: true });
balanceRouter.get("/", balances);
