import mongoose from "mongoose";
import { env, isProduction } from "./env.js";
import { logger } from "../lib/logger.js";
import { OtpRateLimit, Session } from "../models/identity.js";
import { CouponRedemption, PaymentWebhookEvent } from "../models/commerce.js";
import { Invoice, InvoiceCounter } from "../models/invoice.js";
const stateNames = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};
const READY_STATE = {
  disconnected: 0,
  connected: 1,
  connecting: 2,
  disconnecting: 3,
};
mongoose.connection.on("error", (error) => {
  logger.error({ err: error }, "MongoDB connection error");
});
mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB disconnected");
});
export async function connectDatabase() {
  if (Number(mongoose.connection.readyState) === READY_STATE.connected) {
    await ensureRequiredIndexes();
    return;
  }
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5_000,
    maxPoolSize: 10,
    autoIndex: !isProduction,
  });
  await ensureRequiredIndexes();
  logger.info(
    { host: mongoose.connection.host, database: mongoose.connection.name },
    "MongoDB connected",
  );
}
async function ensureRequiredIndexes() {
  await Promise.all([
    Session.createIndexes(),
    OtpRateLimit.createIndexes(),
    CouponRedemption.createIndexes(),
    PaymentWebhookEvent.createIndexes(),
    Invoice.createIndexes(),
    InvoiceCounter.createIndexes(),
  ]);
}
export async function disconnectDatabase() {
  if (Number(mongoose.connection.readyState) === READY_STATE.disconnected) {
    return;
  }
  await mongoose.disconnect();
  logger.info("MongoDB connection closed");
}
export function getDatabaseStatus() {
  const readyState = Number(mongoose.connection.readyState);
  return {
    state: stateNames[readyState] ?? "unknown",
    ready: readyState === READY_STATE.connected,
  };
}
