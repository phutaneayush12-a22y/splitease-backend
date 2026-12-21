import { Router } from "express";
import type { JwtConfig } from "../../config/env.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authController } from "./auth.controller.js";

export function authRouter(config: JwtConfig) {
  const router = Router();
  const controller = authController(config);
  router.post("/register", controller.register);
  router.post("/login", controller.login);
  router.get("/me", authenticate(config), controller.profile);
  return router;
}
