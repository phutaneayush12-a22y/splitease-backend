import type { Request, Response } from "express";
import type { Identity } from "../../middlewares/authenticate.js";
import { validate } from "../../middlewares/validate.js";
import { success } from "../../utils/response.js";
import { groupParams } from "../../validators/common.validator.js";
import { getBalances } from "./balance.service.js";

export async function balances(req: Request, res: Response<unknown, Identity>) {
  const { groupId } = validate(groupParams, req, "params");
  success(res, await getBalances(groupId, res.locals.userId));
}
