export const DEFAULT_PORT = 5000;
export const MAX_PORT = 65535;
export const API_PREFIX = "/api/v1";
export const JWT_ALGORITHM = "HS256";
export const DEFAULT_JWT_EXPIRY_SECONDS = 3600;
export const API_PATH = {
  health: "/health",
  auth: "/auth",
  groups: "/groups",
  expenses: "/:groupId/expenses",
  balances: "/:groupId/balances",
  settlements: "/:groupId/settlements",
} as const;
