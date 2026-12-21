import { z } from "zod";
import { SPLIT_TYPES, MAX_AMOUNT_PAISE } from "../constants/expense.constants.js";
import { amount, objectId, pagination } from "./common.validator.js";

const expenseFields = z.strictObject({
  description: z.string().trim().min(1).max(500),
  amount,
  paidBy: objectId,
  date: z.iso.date().transform(value => new Date(value)),
  splitType: z.enum(SPLIT_TYPES),
  participants: z.array(objectId).min(1),
  shares: z.array(z.strictObject({
    userId: objectId,
    amount: z.number().int().min(0).max(MAX_AMOUNT_PAISE),
  })).min(1).optional(),
});

export const expenseBody = expenseFields;
export const expensePatch = expenseFields.partial().refine(value => Object.keys(value).length > 0, {
  message: "Provide at least one expense field",
});
export const expenseQuery = pagination.extend({
  search: z.string().trim().min(1).max(100).optional(),
  splitType: z.enum(SPLIT_TYPES).optional(),
});

export type ExpenseBody = z.output<typeof expenseBody>;
export type ExpensePatch = z.output<typeof expensePatch>;
