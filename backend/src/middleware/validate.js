import { AppError } from "../lib/AppError.js";
/**
 * Validates and replaces request input with the parsed result.
 * Query strings are intentionally excluded: Express 5 exposes req.query as a
 * read-only getter, so query validation will return a parsed value to callers
 * when the first query-driven endpoint is added.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        next(validationError(result.error.issues));
        return;
      }
      req.params = result.data;
    }
    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        next(validationError(result.error.issues));
        return;
      }
      req.body = result.data;
    }
    next();
  };
}
function validationError(issues) {
  return AppError.unprocessable(
    "Validation failed",
    issues.map((issue) => ({
      field: issue.path.map(String).join("."),
      message: issue.message,
    })),
  );
}
