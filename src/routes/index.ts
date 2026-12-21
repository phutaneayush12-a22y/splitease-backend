import { Router } from "express";

import { authRouter } from "../api/auth/auth.router.js";
import { balanceRouter } from "../api/balances/balance.router.js";
import { expenseRouter } from "../api/expenses/expense.router.js";
import { groupRouter } from "../api/groups/group.router.js";
import { settlementRouter } from "../api/settlements/settlement.router.js";
import { isDatabaseConnected } from "../config/database.js";
import type { JwtConfig } from "../config/env.js";
import { API_PATH, HEALTH_STATUS, HTTP_STATUS, MESSAGE } from "../constants/index.js";
import { authenticate } from "../middlewares/authenticate.js";

const healthRouter = Router();

healthRouter.get(API_PATH.health, (_req, res) => {
  if (!isDatabaseConnected()) {
    res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
      success: false,
      message: MESSAGE.DATABASE_UNAVAILABLE,
    });
    return;
  }

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: MESSAGE.HEALTHY,
    data: {
      server: HEALTH_STATUS.RUNNING,
      mongodb: HEALTH_STATUS.CONNECTED,
    },
  });
});

export function createApiRouter(config: JwtConfig) {
  const router = Router();
  const groups = Router();

  groups.use(authenticate(config));
  groups.use(groupRouter);
  groups.use(API_PATH.expenses, expenseRouter);
  groups.use(API_PATH.balances, balanceRouter);
  groups.use(API_PATH.settlements, settlementRouter);

  router.use(healthRouter);
  router.use(API_PATH.auth, authRouter(config));
  router.use(API_PATH.groups, groups);
  return router;
}
