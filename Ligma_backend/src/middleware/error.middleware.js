import logger from "../utils/logger.util.js";
import config from "../config/env.config.js";

const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  // Unexpected errors can carry driver/Node internals: log them, don't send them.
  const hideDetails = statusCode >= 500 && config.NODE_ENV === "production";

  // The request logger already writes one line per request (with the
  // status), so client errors (4xx) only show up at debug level. Server
  // errors are logged once, with the stack outside production.
  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl.split("?")[0]} failed: ${message}`, {
      stack: config.NODE_ENV === "production" ? undefined : err.stack,
    });
  } else {
    logger.debug(`${req.method} ${req.originalUrl.split("?")[0]} ${statusCode}: ${message}`);
  }

  const response = {
    success: false,
    message: hideDetails ? "Something went wrong. Please try again." : message,
  };

  // Machine-readable error code (e.g. EMAIL_NOT_VERIFIED) for the client.
  // Only string codes — driver errors carry numeric codes we don't expose.
  if (typeof err.code === "string" && /^[A-Z][A-Z0-9_]+$/.test(err.code)) {
    response.code = err.code;
  }

  // Add validation errors or details if any
  if (err.errors) {
    response.errors = err.errors;
  }

  // Structured details for the client (e.g. the current node on 409).
  if (err.data && statusCode < 500) {
    response.data = err.data;
  }

  // Include stack trace in development mode only
  if (config.NODE_ENV === "development") {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

export default errorHandler;
