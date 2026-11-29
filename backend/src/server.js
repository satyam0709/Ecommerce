import { createServer } from "node:http";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env, isProduction } from "./config/env.js";
import { logger } from "./lib/logger.js";
const app = createApp();
const server = createServer(app);
let shuttingDown = false;
let retryTimer;
let retryDelayMs = 2_000;
function scheduleDatabaseRetry() {
  retryTimer = setTimeout(() => {
    retryTimer = undefined;
    void ensureDatabase();
  }, retryDelayMs);
  retryTimer.unref();
  retryDelayMs = Math.min(retryDelayMs * 2, 30_000);
}
async function ensureDatabase() {
  try {
    await connectDatabase();
    retryDelayMs = 2_000;
  } catch (error) {
    logger.error({ err: error, retryInMs: retryDelayMs }, "MongoDB connection failed");
    if (isProduction) {
      logger.fatal("A database connection is required in production; exiting");
      process.exit(1);
    }
    if (!shuttingDown) {
      scheduleDatabaseRetry();
    }
  }
}
async function shutdown(signal) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  logger.info({ signal }, "Shutdown requested");
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }
  const forceTimer = setTimeout(() => {
    logger.error({ timeoutMs: env.SHUTDOWN_TIMEOUT_MS }, "Graceful shutdown timed out");
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();
  try {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
    await disconnectDatabase();
    logger.info("Shutdown complete");
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, "Error during shutdown");
    process.exit(1);
  }
}
server.on("error", (error) => {
  logger.fatal({ err: error }, "HTTP server error");
  process.exit(1);
});
server.listen(env.PORT, env.HOST, () => {
  logger.info(
    { host: env.HOST, port: env.PORT, environment: env.NODE_ENV },
    "HTTP server listening",
  );
  void ensureDatabase();
});
process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled promise rejection");
});
process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "Uncaught exception");
  process.exit(1);
});
