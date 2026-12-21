export const ERROR_MESSAGE = {
  DATABASE_UNAVAILABLE: "Server is running and MongoDB is disconnected.",
  NOT_FOUND: "Route not found.",
  BAD_REQUEST: "Invalid request body.",
  PAYLOAD_TOO_LARGE: "Request body is too large.",
  UNSUPPORTED_MEDIA_TYPE: "Unsupported request body encoding.",
  INTERNAL_SERVER_ERROR: "Internal server error.",
  INVALID_PORT: "PORT must be an integer between 1 and 65535.",
  INVALID_MONGODB_URI: "MONGODB_URI must be a MongoDB connection string.",
  INVALID_FRONTEND_URL: "FRONTEND_URL must be an HTTP or HTTPS origin.",
  INVALID_JWT_SECRET: "JWT_SECRET must contain at least 32 UTF-8 bytes.",
  INVALID_JWT_EXPIRES_IN: "JWT_EXPIRES_IN must be a positive duration such as 3600, 15m, or 1h.",
  STARTUP_FAILED: "Backend startup failed. Check the environment, MongoDB connection and HTTP port.",
} as const;
