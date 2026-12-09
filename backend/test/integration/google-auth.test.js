import "../setup/env.js";

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { User } from "../../src/models/identity.js";
import { api, seedTestUsers, authHeader } from "../setup/harness.js";
import { startDatabase, stopDatabase } from "../setup/db.js";

let users;
let originalFetch;

async function signInWithGoogle(overrides = {}) {
  const profile = {
    sub: `google-${Date.now()}-${Math.random()}`,
    email: "new-google-customer@example.test",
    email_verified: "true",
    aud: "test-google-client-id",
    iss: "https://accounts.google.com",
    name: "New Google Customer",
    picture: "https://lh3.googleusercontent.com/new-customer-avatar",
    ...overrides,
  };
  const currentFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /^https:\/\/oauth2\.googleapis\.com\/tokeninfo\?/);
    return { ok: true, json: async () => profile };
  };
  try {
    return await api.post("/api/v1/auth/google").send({ idToken: "test-google-id-token" });
  } finally {
    globalThis.fetch = currentFetch;
  }
}

before(async () => {
  originalFetch = globalThis.fetch;
  await startDatabase();
  users = await seedTestUsers();
});

after(async () => {
  globalThis.fetch = originalFetch;
  await stopDatabase();
});

describe("Google sign-in and new customer checkout profile", () => {
  it("creates a verified customer with the Google profile and requires address and phone at checkout", async () => {
    const result = await signInWithGoogle();

    assert.equal(result.status, 200);
    const signedInUser = result.body.data.user;
    assert.equal(signedInUser.email, "new-google-customer@example.test");
    assert.equal(signedInUser.name, "New Google Customer");
    assert.equal(signedInUser.isVerified, true);
    assert.equal(signedInUser.avatar, "https://lh3.googleusercontent.com/new-customer-avatar");
    assert.equal(signedInUser.mobile, "");
    assert.deepEqual(signedInUser.addresses, []);

    const storedUser = await User.findById(signedInUser.id).lean();
    assert.equal(storedUser.isVerified, true);
    assert.equal(storedUser.googleId.startsWith("google-"), true);
    assert.equal(storedUser.avatar, signedInUser.avatar);

    const profile = await api
      .get("/api/v1/auth/me")
      .set("Authorization", authHeader(result.body.data.accessToken));
    assert.equal(profile.status, 200);
    assert.equal(profile.body.data.isVerified, true);
    assert.equal(profile.body.data.addresses.length, 0);

    const checkoutWithoutAddress = await api
      .post("/api/v1/orders/checkout")
      .set("Authorization", authHeader(result.body.data.accessToken))
      .send({ paymentMethod: "cod" });
    assert.equal(checkoutWithoutAddress.status, 422);

    const checkoutWithoutPhone = await api
      .post("/api/v1/orders/checkout")
      .set("Authorization", authHeader(result.body.data.accessToken))
      .send({
        paymentMethod: "cod",
        shippingAddress: {
          fullName: signedInUser.name,
          line1: "20 New Customer Street",
          city: "Mumbai",
          state: "Maharashtra",
          postalCode: "400001",
        },
      });
    assert.equal(checkoutWithoutPhone.status, 422);
  });

  it("links an existing customer by verified email without replacing their saved profile", async () => {
    const existing = await User.findById(users.customerA.user._id);
    existing.addresses.push({
      label: "Home",
      fullName: existing.name,
      phone: "9876543210",
      line1: "20 Existing Street",
      city: "Mumbai",
      state: "Maharashtra",
      postalCode: "400001",
      country: "India",
      isDefault: true,
    });
    await existing.save();

    const result = await signInWithGoogle({
      sub: "google-existing-customer",
      email: existing.email,
      name: "Different Google Display Name",
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.data.user.id, String(existing._id));
    assert.equal(result.body.data.user.name, existing.name);
    assert.equal(result.body.data.user.addresses.length, 1);
    assert.equal(await User.countDocuments({ email: existing.email }), 1);

    const linked = await User.findById(existing._id).lean();
    assert.equal(linked.googleId, "google-existing-customer");
    assert.equal(linked.addresses[0].line1, "20 Existing Street");
  });

  it("does not link Google credentials to staff or blocked accounts", async () => {
    const staffResult = await signInWithGoogle({
      sub: "google-staff-attempt",
      email: users.superadmin.user.email,
    });
    assert.equal(staffResult.status, 401);
    assert.equal(
      await User.findById(users.superadmin.user._id).then((user) => user.googleId),
      null,
    );

    const blocked = await User.create({
      name: "Blocked Customer",
      email: "blocked-google@example.test",
      role: "customer",
      isVerified: false,
      isActive: false,
      status: "blocked",
    });
    const blockedResult = await signInWithGoogle({
      sub: "google-blocked-attempt",
      email: blocked.email,
    });
    assert.equal(blockedResult.status, 401);
    const unchanged = await User.findById(blocked._id).lean();
    assert.equal(unchanged.googleId, null);
    assert.equal(unchanged.isVerified, false);
  });

  it("rejects a second Google identity for an already-linked customer email", async () => {
    const existing = await User.findById(users.customerB.user._id);
    existing.googleId = "google-first-identity";
    await existing.save();

    const result = await signInWithGoogle({
      sub: "google-second-identity",
      email: existing.email,
    });

    assert.equal(result.status, 401);
    assert.equal(
      await User.findById(existing._id).then((user) => user.googleId),
      "google-first-identity",
    );
  });
});
