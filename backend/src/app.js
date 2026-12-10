import express from "express";
import path from "node:path";
import { env } from "./config/env.js";
import { sendSuccess } from "./lib/apiResponse.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFoundHandler } from "./middleware/notFound.js";
import { readOnlyDemoGuard } from "./middleware/auth.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { sanitizeRequestBody } from "./middleware/sanitizeBody.js";
import {
  apiRateLimiter,
  authRateLimiter,
  corsMiddleware,
  httpParameterPollutionGuard,
  securityHeaders,
  verifyRequestOrigin,
} from "./middleware/security.js";
import { apiRouter } from "./routes/index.js";
import { adminDashboardRouter } from "./routes/admin-dashboard.routes.js";
const JSON_BODY_LIMIT = "1mb";
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(requestLogger);
  app.use(securityHeaders);
  app.use(corsMiddleware);
  app.use(httpParameterPollutionGuard);
  app.use("/api", apiRateLimiter);
  app.use("/api/v1/auth", authRateLimiter);
  app.use(verifyRequestOrigin);
  // Gateway webhooks must be verified against the exact raw payload.
  app.use("/api/v1/payments/webhook", express.raw({ type: "*/*", limit: JSON_BODY_LIMIT }));
  app.use(express.json({ limit: JSON_BODY_LIMIT, strict: true }));
  app.use(express.urlencoded({ extended: false, limit: JSON_BODY_LIMIT }));
  app.use(sanitizeRequestBody);
  app.use("/api", readOnlyDemoGuard);
  app.get("/", (_req, res) => {
    sendSuccess(
      res,
      { name: "Loom & Line API", version: "v1", health: "/api/v1/health" },
      { message: "Loom & Line API" },
    );
  });
  app.use(
    "/uploads",
    express.static(path.resolve(process.cwd(), env.UPLOAD_DIR), { fallthrough: false }),
  );
  app.use("/api/admin/dashboard", adminDashboardRouter);
  app.use("/api/v1", apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
