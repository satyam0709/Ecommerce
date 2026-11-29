export class AppError extends Error {
  isOperational = true;
  constructor(message, statusCode = 500, options = {}) {
    super(message, { cause: options.cause });
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = options.code ?? defaultCodeForStatus(statusCode);
    this.details = options.details;
  }
  static badRequest(message = "Bad request", details) {
    return new AppError(message, 400, { code: "BAD_REQUEST", details });
  }
  static unauthorized(message = "Authentication required") {
    return new AppError(message, 401, { code: "UNAUTHORIZED" });
  }
  static forbidden(message = "You do not have permission to perform this action") {
    return new AppError(message, 403, { code: "FORBIDDEN" });
  }
  static notFound(message = "Resource not found") {
    return new AppError(message, 404, { code: "NOT_FOUND" });
  }
  static conflict(message = "Resource already exists") {
    return new AppError(message, 409, { code: "CONFLICT" });
  }
  static unprocessable(message = "Validation failed", details) {
    return new AppError(message, 422, { code: "VALIDATION_ERROR", details });
  }
  static tooManyRequests(message = "Too many requests") {
    return new AppError(message, 429, { code: "RATE_LIMITED" });
  }
  static internal(message = "Something went wrong", cause) {
    return new AppError(message, 500, { code: "INTERNAL_ERROR", cause });
  }
}
function defaultCodeForStatus(statusCode) {
  switch (statusCode) {
    case 400:
      return "BAD_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 422:
      return "VALIDATION_ERROR";
    case 429:
      return "RATE_LIMITED";
    default:
      return statusCode >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR";
  }
}
