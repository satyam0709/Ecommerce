import { Router } from "express";
import { getDatabaseStatus } from "../config/database.js";
import { env } from "../config/env.js";
import { sendError, sendSuccess } from "../lib/apiResponse.js";
import { requestMeta } from "../lib/requestId.js";
export const healthRouter = Router();
healthRouter.get("/health", (req, res) => {
  const database = getDatabaseStatus();
  sendSuccess(
    res,
    {
      status: database.ready ? "ok" : "degraded",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
      database,
    },
    {
      message: database.ready
        ? "Service is healthy"
        : "Service is running without a database connection",
      meta: requestMeta(req),
    },
  );
});
healthRouter.get("/health/ready", (req, res) => {
  const database = getDatabaseStatus();
  if (!database.ready) {
    sendError(res, "Service is not ready", {
      status: 503,
      code: "NOT_READY",
      meta: requestMeta(req),
    });
    return;
  }
  sendSuccess(res, { database }, { message: "Service is ready", meta: requestMeta(req) });
});
