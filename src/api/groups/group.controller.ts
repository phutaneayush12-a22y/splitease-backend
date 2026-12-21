import type { Request, Response } from "express";
import type { Identity } from "../../middlewares/authenticate.js";
import { validate } from "../../middlewares/validate.js";
import { success } from "../../utils/response.js";
import { groupParams } from "../../validators/common.validator.js";
import { groupBody, memberBody } from "../../validators/group.validator.js";
import { addMember, createGroup, getGroup, listGroups } from "./group.service.js";

export const groupController = {
  async create(req: Request, res: Response<unknown, Identity>) {
    const { name, description } = validate(groupBody, req, "body");
    success(res, await createGroup(name, description, res.locals.userId), 201);
  },
  async list(_req: Request, res: Response<unknown, Identity>) {
    success(res, await listGroups(res.locals.userId));
  },
  async details(req: Request, res: Response<unknown, Identity>) {
    const { groupId } = validate(groupParams, req, "params");
    success(res, await getGroup(groupId, res.locals.userId));
  },
  async addMember(req: Request, res: Response<unknown, Identity>) {
    const { groupId } = validate(groupParams, req, "params");
    const { email } = validate(memberBody, req, "body");
    success(res, await addMember(groupId, res.locals.userId, email));
  },
};
