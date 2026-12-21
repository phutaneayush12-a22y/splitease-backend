import { z } from "zod";
import { DEFAULT_PAGE_SIZE, MAX_AMOUNT_PAISE, MAX_PAGE_SIZE } from "../constants/expense.constants.js";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID").toLowerCase();
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const amount = z.number().int().min(1).max(MAX_AMOUNT_PAISE);
export const groupParams = z.strictObject({ groupId: objectId });
export const expenseParams = groupParams.extend({ expenseId: objectId });

function queryInteger(max: number, fallback: number) {
  return z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().min(1).max(max))
    .optional().transform(value => value ?? fallback);
}

export const pagination = z.strictObject({
  page: queryInteger(100_000, 1),
  limit: queryInteger(MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE),
});
