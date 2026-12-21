import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";

import { HTTP_STATUS, MESSAGE } from "../constants/index.js";
import { ApiError } from "../utils/api-error.js";

const requestErrors = new Map<number, string>([
  [HTTP_STATUS.BAD_REQUEST, MESSAGE.BAD_REQUEST],
  [HTTP_STATUS.PAYLOAD_TOO_LARGE, MESSAGE.PAYLOAD_TOO_LARGE],
  [HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE, MESSAGE.UNSUPPORTED_MEDIA_TYPE],
]);

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({ success: false, message: error.message });
    return;
  }

  if (error instanceof ZodError) {
    const details = error.issues.map(issue => ({
      field: issue.path.join("."),
      message: issue.code === "unrecognized_keys" ? "Unexpected field." : issue.message,
    }));
    res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: "Invalid request.", details });
    return;
  }

  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
    res.status(HTTP_STATUS.CONFLICT).json({ success: false, message: "A record already exists." });
    return;
  }
  if (error instanceof mongoose.Error.MongooseServerSelectionError ||
      error instanceof mongoose.mongo.MongoNetworkError) {
    res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({ success: false, message: MESSAGE.DATABASE_UNAVAILABLE });
    return;
  }

  const status = error instanceof Error && "status" in error ? error.status : undefined;
  const message = typeof status === "number" ? requestErrors.get(status) : undefined;

  if (typeof status === "number" && message) {
    res.status(status).json({ success: false, message });
    return;
  }

  res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
    success: false,
    message: MESSAGE.INTERNAL_SERVER_ERROR,
  });
};
