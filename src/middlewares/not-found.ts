import type { RequestHandler } from "express";

import { HTTP_STATUS, MESSAGE } from "../constants/index.js";

export const notFound: RequestHandler = (_req, res) => {
  res.status(HTTP_STATUS.NOT_FOUND).json({
    success: false,
    message: MESSAGE.NOT_FOUND,
  });
};
