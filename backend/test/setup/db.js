/**
 * Phase 0 – In-memory MongoDB with replica-set support.
 *
 * Uses mongodb-memory-server to spin up a single-node replica set
 * so Mongoose transactions work in tests.
 *
 * Usage:
 *   import { startDatabase, stopDatabase, clearDatabase } from "./db.js";
 *   // call startDatabase() once in the global setup
 *   // call clearDatabase() between tests when needed
 *   // call stopDatabase() in the global teardown
 */
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { OtpRateLimit, Session } from "../../src/models/identity.js";
import { CouponRedemption, PaymentWebhookEvent } from "../../src/models/commerce.js";
import { Invoice, InvoiceCounter } from "../../src/models/invoice.js";
import { closeInvoiceBrowser } from "../../src/services/invoice-pdf.js";

/** @type {MongoMemoryReplSet | null} */
let replSet = null;

/**
 * Starts a single-node replica set and connects Mongoose to it.
 * Sets process.env.MONGODB_URI so env.js (if loaded later) picks it up.
 */
export async function startDatabase() {
  replSet = await MongoMemoryReplSet.create({
    binary: { version: "8.2.11" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  const uri = replSet.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 5,
  });
  await Promise.all([
    Session.createIndexes(),
    OtpRateLimit.createIndexes(),
    CouponRedemption.createIndexes(),
    PaymentWebhookEvent.createIndexes(),
    Invoice.createIndexes(),
    InvoiceCounter.createIndexes(),
  ]);
}

/**
 * Drops every collection in the current database.
 * Useful between test suites to ensure isolation.
 */
export async function clearDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

/**
 * Disconnects Mongoose and stops the in-memory server.
 */
export async function stopDatabase() {
  await closeInvoiceBrowser();
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}
