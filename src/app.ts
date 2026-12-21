import cors from "cors";
import express from "express";
import helmet from "helmet";
import type { JwtConfig } from "./config/env.js";

import { API_PREFIX } from "./constants/index.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFound } from "./middlewares/not-found.js";
import { createApiRouter } from "./routes/index.js";

export function createApp(frontendOrigin: string, jwt: JwtConfig) {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: frontendOrigin }));
  app.use(express.json({ limit: "100kb" }));
  app.use(API_PREFIX, createApiRouter(jwt));
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
