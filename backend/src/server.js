import { createServer } from "node:http";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env, isProduction } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { closeRealtime, initRealtime } from "./lib/realtime.js";
import { User } from "./models/identity.js";
import { expireOnlineReservations } from "./services/payment-state.js";
import { closeInvoiceBrowser } from "./services/invoice-pdf.js";
const app = createApp();
const server = createServer(app);
initRealtime(server);
let shuttingDown = false;
let legacyRefreshTokensMigrated = false;
let retryTimer;
let reservationTimer;
let retryDelayMs = 2_000;
function startReservationWorker() {
  if (reservationTimer) {
    return;
  }
  reservationTimer = setInterval(() => {
    void expireOnlineReservations().catch((error) => {
      logger.error({ err: error }, "Failed to expire online payment reservations");
    });
  }, 30_000);
  reservationTimer.unref();
}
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
    if (!legacyRefreshTokensMigrated) {
      const result = await User.collection.updateMany(
        { refreshTokenHash: { $exists: true } },
        { $unset: { refreshTokenHash: "" } },
      );
      if (result.modifiedCount > 0) {
        logger.info(
          { migratedUsers: result.modifiedCount },
          "Removed legacy single-device refresh tokens; users must sign in again",
        );
      }
      legacyRefreshTokensMigrated = true;
    }
    retryDelayMs = 2_000;
    startReservationWorker();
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
  if (reservationTimer) {
    clearInterval(reservationTimer);
    reservationTimer = undefined;
  }
  const forceTimer = setTimeout(() => {
    logger.error({ timeoutMs: env.SHUTDOWN_TIMEOUT_MS }, "Graceful shutdown timed out");
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();
  try {
    await closeRealtime();
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
    await closeInvoiceBrowser();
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
