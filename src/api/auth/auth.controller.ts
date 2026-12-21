import type { Request, Response } from "express";
import type { JwtConfig } from "../../config/env.js";
import type { Identity } from "../../middlewares/authenticate.js";
import { validate } from "../../middlewares/validate.js";
import { success } from "../../utils/response.js";
import { loginBody, registerBody } from "../../validators/auth.validator.js";
import { login, profile, register } from "./auth.service.js";

export function authController(config: JwtConfig) {
  return {
    async register(req: Request, res: Response) {
      success(res, await register(validate(registerBody, req, "body"), config), 201);
    },
    async login(req: Request, res: Response) {
      success(res, await login(validate(loginBody, req, "body"), config));
    },
    async profile(_req: Request, res: Response<unknown, Identity>) {
      success(res, await profile(res.locals.userId));
    },
  };
}
