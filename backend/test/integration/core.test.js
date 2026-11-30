/**
 * Phase 0 – Core integration tests.
 *
 * Verifies the test harness works, users are seeded correctly,
 * and runs a first-pass permission matrix across critical routes.
 */

// Must come first – sets env vars before the app loads
import "../setup/env.js";

import assert from "node:assert/strict";
import { before, after, describe, it } from "node:test";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { api, seedTestUsers, authHeader } from "../setup/harness.js";
import { Setting } from "../../src/models/system.js";

let users;

before(async () => {
  await startDatabase();
  users = await seedTestUsers();
});

after(async () => {
  await stopDatabase();
});

// ─── Harness smoke tests ────────────────────────────────────────────

describe("Test harness", () => {
  it("boots the app and responds to GET /", async () => {
    const res = await api.get("/");
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.name, "Loom & Line API");
  });

  it("responds to GET /api/v1/health", async () => {
    const res = await api.get("/api/v1/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  it("returns 404 for unknown routes", async () => {
    const res = await api.get("/api/v1/nonexistent");
    assert.equal(res.status, 404);
  });

  it("allows the storefront session and installer headers through CORS preflight", async () => {
    const res = await api
      .options("/api/v1/installation/install")
      .set("Origin", "http://localhost:3000")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type,x-session-id,x-installation-token");
    assert.equal(res.status, 204);
    assert.match(res.headers["access-control-allow-headers"], /x-session-id/i);
    assert.match(res.headers["access-control-allow-headers"], /x-installation-token/i);
  });
});

describe("Test users", () => {
  it("seeded all five users", () => {
    assert.ok(users.customerA, "customerA missing");
    assert.ok(users.customerB, "customerB missing");
    assert.ok(users.staff, "staff missing");
    assert.ok(users.manager, "manager missing");
    assert.ok(users.superadmin, "superadmin missing");
  });

  it("customerA can authenticate via GET /api/v1/auth/me", async () => {
    const res = await api
      .get("/api/v1/auth/me")
      .set("Authorization", authHeader(users.customerA.token));
    assert.equal(res.status, 200);
    assert.equal(res.body.data.email, "customer-a@test.local");
    assert.equal(res.body.data.role, "customer");
  });

  it("superadmin can authenticate via GET /api/v1/auth/me", async () => {
    const res = await api
      .get("/api/v1/auth/me")
      .set("Authorization", authHeader(users.superadmin.token));
    assert.equal(res.status, 200);
    assert.equal(res.body.data.role, "superadmin");
  });

  it("unauthenticated GET /api/v1/auth/me → 401", async () => {
    const res = await api.get("/api/v1/auth/me");
    assert.equal(res.status, 401);
  });
});

// ─── Permission matrix: admin-only routes ───────────────────────────

describe("Permission matrix: admin-only routes", () => {
  const adminRoutes = [
    { method: "get", path: "/api/v1/dashboard" },
    { method: "get", path: "/api/v1/reports/sales" },
    { method: "get", path: "/api/v1/reports/products" },
    { method: "get", path: "/api/v1/reports/customers" },
    { method: "get", path: "/api/v1/reports/orders" },
    { method: "get", path: "/api/v1/reports/payments" },
    { method: "get", path: "/api/v1/reports/returns" },
    { method: "get", path: "/api/v1/reports/inventory" },
    { method: "get", path: "/api/v1/reports/low-stock" },
    { method: "get", path: "/api/v1/reports/tax" },
    { method: "get", path: "/api/v1/activity" },
    { method: "get", path: "/api/v1/tax" },
    { method: "get", path: "/api/v1/payments/gateways" },
    { method: "get", path: "/api/v1/settings/admin" },
    { method: "get", path: "/api/v1/contact" },
    { method: "get", path: "/api/v1/notifications" },
  ];

  for (const route of adminRoutes) {
    it(`${route.method.toUpperCase()} ${route.path} → unauthenticated = 401`, async () => {
      const res = await api[route.method](route.path);
      assert.equal(res.status, 401, `Expected 401, got ${res.status}`);
    });

    it(`${route.method.toUpperCase()} ${route.path} → customer = 403`, async () => {
      const res = await api[route.method](route.path).set(
        "Authorization",
        authHeader(users.customerA.token),
      );
      assert.equal(res.status, 403, `Expected 403 for customer, got ${res.status}`);
    });

    it(`${route.method.toUpperCase()} ${route.path} → superadmin = allowed`, async () => {
      const res = await api[route.method](route.path).set(
        "Authorization",
        authHeader(users.superadmin.token),
      );
      assert.ok(
        res.status !== 401 && res.status !== 403,
        `Superadmin should be allowed, got ${res.status}`,
      );
    });
  }

  it("staff without reports:view cannot read reports", async () => {
    const res = await api
      .get("/api/v1/reports/sales")
      .set("Authorization", authHeader(users.staff.token));
    assert.equal(res.status, 403);
  });

  it("staff without settings:update cannot change store settings", async () => {
    const res = await api
      .patch("/api/v1/settings/site")
      .set("Authorization", authHeader(users.staff.token))
      .send({ value: { name: "Unauthorized update" } });
    assert.equal(res.status, 403);
  });
});

// ─── Confirmed Problem #1: Invoice IDOR ─────────────────────────────

describe("Problem #1 regression: invoice download IDOR", () => {
  it("unauthenticated GET /api/v1/orders/:id/invoice.pdf → 401", async () => {
    // Use a fake ObjectId
    const res = await api.get("/api/v1/orders/000000000000000000000000/invoice.pdf");
    assert.equal(res.status, 401);
  });
});

// ─── Confirmed Problem #5: Installation endpoint ─────────────────────

describe("Problem #5 regression: installation endpoint auth", () => {
  it("GET /api/v1/installation/status is reachable (expected)", async () => {
    const res = await api.get("/api/v1/installation/status");
    assert.equal(res.status, 200);
  });

  it("POST /api/v1/installation/install rejects a missing setup token", async () => {
    const res = await api.post("/api/v1/installation/install").send({
      siteName: "Hacked Store",
      adminName: "Hacker",
      adminEmail: "hacker@evil.local",
      adminPassword: "password123",
    });
    assert.equal(res.status, 401);
  });
});

// ─── Confirmed Problem #13: Settings exposure ─────────────────────

describe("Problem #13 regression: public settings exposure", () => {
  it("public settings exposes only allowlisted storefront fields", async () => {
    await Setting.findOneAndUpdate(
      { key: "tax" },
      { $set: { value: { gstNumber: "PRIVATE-GST-123", defaultRate: 5 } } },
      { upsert: true },
    );
    await Setting.findOneAndUpdate(
      { key: "smtp" },
      { $set: { value: { user: "private-user", password: "private-password" } } },
      { upsert: true },
    );
    await Setting.findOneAndUpdate(
      { key: "bank" },
      { $set: { value: { accountNumber: "PRIVATE-ACCOUNT-123" } } },
      { upsert: true },
    );
    const res = await api.get("/api/v1/settings");
    assert.equal(res.status, 200);
    assert.equal(res.body.data?.site?.name, "Loom & Line");
    assert.equal(res.body.data?.tax, undefined);
    assert.equal(res.body.data?.smtp, undefined, "SMTP should not be exposed to anonymous users");
    assert.equal(res.body.data?.bank, undefined);
  });
});

// ─── Transactions: verify replica set works ──────────────────────

describe("Transaction support", () => {
  it("can start and abort a Mongoose session/transaction", async () => {
    const mongoose = await import("mongoose");
    const session = await mongoose.default.startSession();
    session.startTransaction();
    // Just verify it doesn't throw
    await session.abortTransaction();
    await session.endSession();
  });
});
