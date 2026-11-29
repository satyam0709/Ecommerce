import { AppError } from "../lib/AppError.js";
export const notFoundHandler = (req, _res, next) => {
  next(
    new AppError(`Route not found: ${req.method} ${req.path}`, 404, { code: "ROUTE_NOT_FOUND" }),
  );
};
