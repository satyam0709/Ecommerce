import mongoose from "mongoose";
import { ZodError } from "zod";
import { isProduction } from "../config/env.js";
import { AppError } from "../lib/AppError.js";
import { sendError } from "../lib/apiResponse.js";
import { logger } from "../lib/logger.js";
import { getRequestId } from "../lib/requestId.js";
function isDuplicateKeyError(error) {
  return typeof error === "object" && error !== null && error.code === 11000;
}
function isJsonParseError(error) {
  return error instanceof SyntaxError && error.type === "entity.parse.failed";
}

function isDatabaseUnavailable(error) {
  if (!error || typeof error !== "object") {
    return false;
  }

  const name = typeof error.name === "string" ? error.name : "";
  if (
    name === "MongooseServerSelectionError" ||
    name === "MongoServerSelectionError" ||
    name === "MongoNetworkError" ||
    name === "MongoNotConnectedError" ||
    name === "MongoTimeoutError"
  ) {
    return true;
  }

  const message = typeof error.message === "string" ? error.message : "";
  return /buffering timed out|Client must be connected|Server selection timed out|ECONNREFUSED/i.test(
    message,
  );
}
function normalizeError(error) {
  if (error instanceof AppError) {
    return {
      status: error.statusCode,
      code: error.code,
      message: error.message,
      errors: error.details,
    };
  }
  if (error instanceof ZodError) {
    return {
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Validation failed",
      errors: error.issues.map((issue) => ({
        field: issue.path.map(String).join("."),
        message: issue.message,
      })),
    };
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return {
      status: 422,
      code: "VALIDATION_ERROR",
      message: "Validation failed",
      errors: Object.values(error.errors).map((issue) => ({
        field: issue.path,
        message: issue.message,
      })),
    };
  }
  if (error instanceof mongoose.Error.CastError) {
    return {
      status: 400,
      code: "INVALID_IDENTIFIER",
      message: `Invalid value for ${error.path}`,
    };
  }
  if (isDuplicateKeyError(error)) {
    const keyValue = error.keyValue;
    const fields = keyValue ? Object.keys(keyValue) : [];
    return {
      status: 409,
      code: "DUPLICATE_KEY",
      message:
        fields.length > 0
          ? `A record with this ${fields.join(", ")} already exists`
          : "A record with these values already exists",
    };
  }
  if (isJsonParseError(error)) {
    return {
      status: 400,
      code: "INVALID_JSON",
      message: "Request body is not valid JSON",
    };
  }
  if (isDatabaseUnavailable(error)) {
    return {
      status: 503,
      code: "SERVICE_UNAVAILABLE",
      message: "The database is temporarily unavailable",
    };
  }
  return {
    status: 500,
    code: "INTERNAL_ERROR",
    message: "Something went wrong",
  };
}
export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const cause = error;
  const normalized = normalizeError(cause);
  const requestId = getRequestId(req);
  if (normalized.status >= 500) {
    logger.error(
      { err: cause, status: normalized.status, code: normalized.code, requestId },
      "Request failed",
    );
  } else {
    logger.warn(
      {
        status: normalized.status,
        code: normalized.code,
        message: normalized.message,
        requestId,
      },
      "Request rejected",
    );
  }
  if (isProduction && normalized.status >= 500) {
    normalized.message = "Something went wrong";
  }
  sendError(res, normalized.message, {
    status: normalized.status,
    code: normalized.code,
    errors: normalized.errors,
    meta: requestId ? { requestId } : undefined,
  });
};
