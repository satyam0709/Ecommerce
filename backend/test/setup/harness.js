/**
 * Phase 0 – HTTP integration-test harness.
 *
 * Boots the Express app (without listening on a real port) via supertest
 * and provides helpers to create test users and get auth tokens.
 *
 * Import order matters: env.js must run before anything loads src/config/env.js.
 */

// 1. Inject test env vars before the app loads
import "./env.js";

import { createApp } from "../../src/app.js";
import { hashPassword } from "../../src/password-for-test.js";
import { signJwt } from "../../src/lib/jwt.js";
import { User, Role, Session } from "../../src/models/identity.js";
import supertest from "supertest";

/** The Express app instance used across all integration tests. */
export const app = createApp();

/** Supertest agent bound to the test app – use `api.get(...)` etc. */
export const api = supertest(app);

// ─── Test user factory ──────────────────────────────────────────────

const TEST_PASSWORD = "Test1234!";
let passwordHash;

async function ensurePasswordHash() {
  if (!passwordHash) {
    passwordHash = await hashPassword(TEST_PASSWORD);
  }
  return passwordHash;
}

/**
 * Seed the five canonical test users.
 * Returns an object keyed by role name, each with { user, token }.
 */
export async function seedTestUsers() {
  const hash = await ensurePasswordHash();

  // Create a limited staff role
  const staffRole = await Role.findOneAndUpdate(
    { slug: "limited-staff" },
    {
      $setOnInsert: {
        name: "Limited Staff",
        slug: "limited-staff",
        permissions: [
          "dashboard:view",
          "products:view",
          "categories:view",
          "brands:view",
          "inventory:view",
          "orders:view",
          "orders:update",
          "customers:view",
          "reviews:view",
          "returns:view",
          "returns:update",
        ],
        isActive: true,
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  const specs = [
    {
      key: "customerA",
      data: {
        name: "Customer A",
        email: "customer-a@test.local",
        passwordHash: hash,
        role: "customer",
        isVerified: true,
        isActive: true,
        status: "active",
      },
    },
    {
      key: "customerB",
      data: {
        name: "Customer B",
        email: "customer-b@test.local",
        passwordHash: hash,
        role: "customer",
        isVerified: true,
        isActive: true,
        status: "active",
      },
    },
    {
      key: "staff",
      data: {
        name: "Staff User",
        email: "staff@test.local",
        passwordHash: hash,
        role: "staff",
        roleRef: staffRole._id,
        isVerified: true,
        isActive: true,
        status: "active",
      },
    },
    {
      key: "manager",
      data: {
        name: "Manager User",
        email: "manager@test.local",
        passwordHash: hash,
        role: "admin",
        isVerified: true,
        isActive: true,
        status: "active",
      },
    },
    {
      key: "superadmin",
      data: {
        name: "Super Admin",
        email: "superadmin@test.local",
        passwordHash: hash,
        role: "superadmin",
        isVerified: true,
        isActive: true,
        status: "active",
      },
    },
  ];

  const result = {};

  for (const { key, data } of specs) {
    // Upsert so tests can re-seed safely
    const user = await User.findOneAndUpdate(
      { email: data.email },
      { $setOnInsert: data },
      { upsert: true, returnDocument: "after" },
    );

    const session = await Session.create({
      userId: user._id,
      familyId: `test-${user._id}-${Date.now()}`,
      refreshTokenHash: hash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    const token = signJwt(
      {
        sub: String(user._id),
        role: user.role,
        email: user.email,
        sid: String(session._id),
        type: "access",
      },
      process.env.JWT_SECRET,
      "1h",
    );

    result[key] = { user, token };
  }

  return result;
}

/**
 * Convenience: returns a Bearer token for the given user key.
 * Must call seedTestUsers() first.
 */
export function authHeader(token) {
  return `Bearer ${token}`;
}
