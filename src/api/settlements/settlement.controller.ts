import type { Request, Response } from "express";
import type { Identity } from "../../middlewares/authenticate.js";
import { validate } from "../../middlewares/validate.js";
import { success } from "../../utils/response.js";
import { groupParams, pagination } from "../../validators/common.validator.js";
import { settlementBody } from "../../validators/settlement.validator.js";
import { listSettlements, recordSettlement } from "./settlement.service.js";

export const settlementController = {
  async record(req: Request, res: Response<unknown, Identity>) {
    const { groupId } = validate(groupParams, req, "params");
    const { toUserId, amount } = validate(settlementBody, req, "body");
    success(res, await recordSettlement(groupId, res.locals.userId, toUserId, amount), 201);
  },
  async list(req: Request, res: Response<unknown, Identity>) {
    const { groupId } = validate(groupParams, req, "params");
    const { page, limit } = validate(pagination, req, "query");
    success(res, await listSettlements(groupId, res.locals.userId, page, limit));
  },
};
