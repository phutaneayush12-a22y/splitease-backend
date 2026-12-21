import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import type { JwtConfig } from "../config/env.js";
import { JWT_ALGORITHM } from "../constants/api.constants.js";
import { ApiError } from "../utils/api-error.js";
import { objectId } from "../validators/common.validator.js";

export function authenticate(config: JwtConfig): RequestHandler {
  return (req, res, next) => {
    const token = /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") ?? "")?.[1];
    if (!token) {
      throw new ApiError(401, "Bearer token required.");
    }

    try {
      const payload = jwt.verify(token, config.secret, { algorithms: [JWT_ALGORITHM] });
      const user = objectId.safeParse(typeof payload === "object" ? payload.sub : undefined);
      if (!user.success || typeof payload !== "object" || typeof payload.exp !== "number") {
        throw new Error("Invalid token claims");
      }
      res.locals.userId = user.data;
    } catch {
      throw new ApiError(401, "Invalid or expired token.");
    }
    next();
  };
}

export type Identity = { userId: string };
