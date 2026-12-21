import type { Request, Response } from "express";
import type { Identity } from "../../middlewares/authenticate.js";
import { validate } from "../../middlewares/validate.js";
import { success } from "../../utils/response.js";
import { expenseParams, groupParams } from "../../validators/common.validator.js";
import { expenseBody, expensePatch, expenseQuery } from "../../validators/expense.validator.js";
import { createExpense, deleteExpense, listExpenses, updateExpense } from "./expense.service.js";

export const expenseController = {
  async create(req: Request, res: Response<unknown, Identity>) {
    const { groupId } = validate(groupParams, req, "params");
    success(res, await createExpense(groupId, res.locals.userId, validate(expenseBody, req, "body")), 201);
  },
  async list(req: Request, res: Response<unknown, Identity>) {
    const { groupId } = validate(groupParams, req, "params");
    const { page, limit, search, splitType } = validate(expenseQuery, req, "query");
    success(res, await listExpenses(groupId, res.locals.userId, page, limit, search, splitType));
  },
  async update(req: Request, res: Response<unknown, Identity>) {
    const { groupId, expenseId } = validate(expenseParams, req, "params");
    success(res, await updateExpense(groupId, expenseId, res.locals.userId, validate(expensePatch, req, "body")));
  },
  async remove(req: Request, res: Response<unknown, Identity>) {
    const { groupId, expenseId } = validate(expenseParams, req, "params");
    await deleteExpense(groupId, expenseId, res.locals.userId);
    res.status(204).end();
  },
};
