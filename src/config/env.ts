import { config } from "dotenv";

import { DEFAULT_JWT_EXPIRY_SECONDS, DEFAULT_PORT, MAX_PORT, MESSAGE } from "../constants/index.js";

export interface JwtConfig {
  secret: string;
  expiresIn: number;
}

export class ConfigError extends Error {}

function loadJwtConfig(): JwtConfig {
  const secret = process.env.JWT_SECRET;
  if (!secret?.trim() || Buffer.byteLength(secret, "utf8") < 32) {
    throw new ConfigError(MESSAGE.INVALID_JWT_SECRET);
  }

  const value = process.env.JWT_EXPIRES_IN ?? String(DEFAULT_JWT_EXPIRY_SECONDS);
  const duration = /^(\d+)([smhd])?$/.exec(value);
  const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  const expiresIn = duration ? Number(duration[1]) * units[duration[2] ?? "s"] : NaN;
  if (!Number.isSafeInteger(expiresIn) || expiresIn <= 0 || expiresIn > 2_147_483_647) {
    throw new ConfigError(MESSAGE.INVALID_JWT_EXPIRES_IN);
  }
  return { secret, expiresIn };
}

export function loadEnv() {
  config({ quiet: true });

  const portValue = process.env.PORT ?? String(DEFAULT_PORT);
  const port = Number(portValue);
  if (!/^\d+$/.test(portValue) || port < 1 || port > MAX_PORT) {
    throw new ConfigError(MESSAGE.INVALID_PORT);
  }

  const mongodbUri = process.env.MONGODB_URI?.trim();
  if (!mongodbUri || !/^mongodb(?:\+srv)?:\/\/\S+$/.test(mongodbUri)) {
    throw new ConfigError(MESSAGE.INVALID_MONGODB_URI);
  }

  const frontendUrl = process.env.FRONTEND_URL?.trim();
  const origin = frontendUrl ? URL.parse(frontendUrl) : null;
  if (
    !origin ||
    !["http:", "https:"].includes(origin.protocol) ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  ) {
    throw new ConfigError(MESSAGE.INVALID_FRONTEND_URL);
  }

  return { port, mongodbUri, frontendOrigin: origin.origin, jwt: loadJwtConfig() };
}
