import "../setup/env.js";

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { hashPassword } from "../../src/lib/password.js";
import { decryptSecret, isEncryptedSecret } from "../../src/lib/secrets.js";
import { OtpToken, User } from "../../src/models/identity.js";
import { api } from "../setup/harness.js";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { generateTotpCode } from "../../src/services/totp.js";

const TEST_PASSWORD = "Testing123!";
const TEST_ORIGIN = "http://localhost:3000";
let originalFetch;
const sentEmailBodies = [];
let sequence = 0;

async function createUser(role = "customer") {
  sequence += 1;
  return User.create({
    name: `Auth Test ${sequence}`,
    email: `auth-test-${Date.now()}-${sequence}@test.local`,
    passwordHash: await hashPassword(TEST_PASSWORD),
    role,
    isVerified: true,
    isActive: true,
  });
}

function refreshCookie(response) {
  const cookies = response.headers["set-cookie"] ?? [];
  const cookie = cookies
    .map((value) => value.split(";")[0])
    .find((value) => value.startsWith("ll_refresh="));
  assert.ok(cookie, "expected the server to set the refresh cookie");
  return cookie;
}

function refreshWithCookie(cookie) {
  return api.post("/api/v1/auth/refresh").set("Cookie", cookie).set("Origin", TEST_ORIGIN).send({});
}

async function login(user, password = TEST_PASSWORD, path = "/api/v1/auth/login", totpCode) {
  return api.post(path).send({
    identifier: user.email,
    password,
    rememberMe: true,
    ...(totpCode ? { totpCode } : {}),
  });
}

async function setResetCode(user, code = "123456") {
  await OtpToken.create({
    identifier: user.email,
    channel: "email",
    purpose: "reset",
    codeHash: await hashPassword(code),
    expiresAt: new Date(Date.now() + 5 * 60_000),
  });
}

before(async () => {
  await startDatabase();
  originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input).startsWith("https://api.brevo.com/v3/smtp/email")) {
      sentEmailBodies.push(JSON.parse(init.body));
      return { ok: true, status: 201 };
    }
    return originalFetch(input, init);
  };
});

after(async () => {
  globalThis.fetch = originalFetch;
  await stopDatabase();
});

describe("Phase 2 authentication and sessions", () => {
  it("matches the RFC TOTP test vector", () => {
    assert.equal(generateTotpCode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", new Date(59_000)), "287082");
  });

  it("keeps refresh sessions independent across logins", async () => {
    const user = await createUser();
    const first = await login(user);
    const second = await login(user);

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(first.body.data.refreshToken, undefined);
    const firstCookie = refreshCookie(first);
    const secondCookie = refreshCookie(second);
    assert.notEqual(firstCookie, secondCookie);

    const firstRefresh = await refreshWithCookie(firstCookie);
    const secondRefresh = await refreshWithCookie(secondCookie);

    assert.equal(firstRefresh.status, 200);
    assert.equal(secondRefresh.status, 200);
  });

  it("allows a user to list and revoke only their own sessions", async () => {
    const user = await createUser();
    const otherUser = await createUser();
    const current = await login(user);
    const other = await login(user);
    const foreign = await login(otherUser);

    const listed = await api
      .get("/api/v1/auth/sessions")
      .set("Authorization", `Bearer ${current.body.data.accessToken}`);
    assert.equal(listed.status, 200);
    assert.equal(listed.body.data.length, 2);
    assert.ok(listed.body.data.some((session) => session.current));
    assert.ok(listed.body.data.every((session) => !("refreshTokenHash" in session)));

    const foreignSessionId = (
      await api
        .get("/api/v1/auth/sessions")
        .set("Authorization", `Bearer ${foreign.body.data.accessToken}`)
    ).body.data[0].id;
    const cannotRevokeForeign = await api
      .delete(`/api/v1/auth/sessions/${foreignSessionId}`)
      .set("Authorization", `Bearer ${current.body.data.accessToken}`);
    assert.equal(cannotRevokeForeign.status, 404);

    const otherSessionId = listed.body.data.find((session) => !session.current).id;
    const revoked = await api
      .delete(`/api/v1/auth/sessions/${otherSessionId}`)
      .set("Authorization", `Bearer ${current.body.data.accessToken}`);
    assert.equal(revoked.status, 200);
    const otherAccess = await api
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${other.body.data.accessToken}`);
    assert.equal(otherAccess.status, 401);
  });

  it("revokes a session family when a rotated refresh token is replayed", async () => {
    const user = await createUser();
    const session = await login(user);
    const oldCookie = refreshCookie(session);
    const rotation = await refreshWithCookie(oldCookie);
    assert.equal(rotation.status, 200);

    const replay = await refreshWithCookie(oldCookie);
    assert.equal(replay.status, 401);

    const rotatedCookie = refreshCookie(rotation);
    const revoked = await refreshWithCookie(rotatedCookie);
    assert.equal(revoked.status, 401);
  });

  it("requires an allowlisted Origin for refresh-cookie requests", async () => {
    const user = await createUser();
    const cookie = refreshCookie(await login(user));

    const missingOrigin = await api.post("/api/v1/auth/refresh").set("Cookie", cookie).send({});
    assert.equal(missingOrigin.status, 403);
    assert.equal(missingOrigin.body.code, "ORIGIN_REQUIRED");

    const deniedOrigin = await api
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie)
      .set("Origin", "https://attacker.example")
      .send({});
    assert.equal(deniedOrigin.status, 403);

    const allowedOrigin = await refreshWithCookie(cookie);
    assert.equal(allowedOrigin.status, 200);
  });

  it("revokes all active sessions and their access tokens on logout-all", async () => {
    const user = await createUser();
    const first = await login(user);
    const second = await login(user);

    const logout = await api
      .post("/api/v1/auth/logout-all")
      .set("Authorization", `Bearer ${first.body.data.accessToken}`)
      .send({});
    assert.equal(logout.status, 200);

    const access = await api
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${second.body.data.accessToken}`);
    const refresh = await refreshWithCookie(refreshCookie(second));
    assert.equal(access.status, 401);
    assert.equal(refresh.status, 401);
  });

  it("revokes refresh and access tokens after a password reset", async () => {
    const user = await createUser();
    const session = await login(user);
    await setResetCode(user);

    const reset = await api.post("/api/v1/auth/reset-password").send({
      email: user.email,
      otp: "123456",
      newPassword: "NewPassword123!",
    });
    assert.equal(reset.status, 200);

    const access = await api
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${session.body.data.accessToken}`);
    const refresh = await refreshWithCookie(refreshCookie(session));
    assert.equal(access.status, 401);
    assert.equal(refresh.status, 401);
  });

  it("revokes all sessions after an authenticated password change", async () => {
    const user = await createUser();
    const session = await login(user);
    const change = await api
      .patch("/api/v1/auth/password")
      .set("Authorization", `Bearer ${session.body.data.accessToken}`)
      .send({ currentPassword: TEST_PASSWORD, newPassword: "ChangedPassword123!" });
    assert.equal(change.status, 200);

    const oldAccess = await api
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${session.body.data.accessToken}`);
    assert.equal(oldAccess.status, 401);

    const freshLogin = await login(user, "ChangedPassword123!");
    assert.equal(freshLogin.status, 200);
  });

  it("uses a separate admin login and rejects customer accounts there", async () => {
    const customer = await createUser("customer");
    const admin = await createUser("admin");

    const customerLogin = await login(customer, TEST_PASSWORD, "/api/v1/auth/admin/login");
    const adminLogin = await login(admin, TEST_PASSWORD, "/api/v1/auth/admin/login");
    assert.equal(customerLogin.status, 401);
    assert.equal(adminLogin.status, 200);
  });

  it("allows administrators to enroll encrypted TOTP and requires it at admin login", async () => {
    const admin = await createUser("admin");
    const initialLogin = await login(admin, TEST_PASSWORD, "/api/v1/auth/admin/login");
    const setup = await api
      .post("/api/v1/auth/totp/setup")
      .set("Authorization", `Bearer ${initialLogin.body.data.accessToken}`)
      .send({ password: TEST_PASSWORD });

    assert.equal(setup.status, 200);
    assert.match(setup.body.data.otpauthUrl, /^otpauth:\/\/totp\//);
    const storedPending = await User.findById(admin._id).select("+totpPendingSecret").lean();
    assert.ok(isEncryptedSecret(storedPending.totpPendingSecret));
    assert.notEqual(storedPending.totpPendingSecret, setup.body.data.secret);

    const enable = await api
      .post("/api/v1/auth/totp/enable")
      .set("Authorization", `Bearer ${initialLogin.body.data.accessToken}`)
      .send({ code: generateTotpCode(setup.body.data.secret, new Date(Date.now() - 30_000)) });
    assert.equal(enable.status, 200);
    assert.equal(enable.body.data.enabled, true);
    assert.equal(enable.body.data.recoveryCodes.length, 10);

    const stored = await User.findById(admin._id)
      .select("+totpSecret +totpRecoveryCodeHashes")
      .lean();
    assert.ok(isEncryptedSecret(stored.totpSecret));
    assert.equal(decryptSecret(stored.totpSecret), setup.body.data.secret);
    assert.equal(stored.totpRecoveryCodeHashes.length, 10);

    const missingCode = await login(admin, TEST_PASSWORD, "/api/v1/auth/admin/login");
    assert.equal(missingCode.status, 401);
    const validCode = await login(
      admin,
      TEST_PASSWORD,
      "/api/v1/auth/admin/login",
      generateTotpCode(setup.body.data.secret),
    );
    assert.equal(validCode.status, 200);

    const recoveryCode = enable.body.data.recoveryCodes[0];
    const recovered = await login(admin, TEST_PASSWORD, "/api/v1/auth/admin/login", recoveryCode);
    assert.equal(recovered.status, 200);
    const replayedRecoveryCode = await login(
      admin,
      TEST_PASSWORD,
      "/api/v1/auth/admin/login",
      recoveryCode,
    );
    assert.equal(replayedRecoveryCode.status, 401);
  });

  it("requires a fresh TOTP step to disable admin two-factor authentication", async () => {
    const admin = await createUser("staff");
    const initialLogin = await login(admin, TEST_PASSWORD, "/api/v1/auth/admin/login");
    const setup = await api
      .post("/api/v1/auth/totp/setup")
      .set("Authorization", `Bearer ${initialLogin.body.data.accessToken}`)
      .send({ password: TEST_PASSWORD });
    const enabled = await api
      .post("/api/v1/auth/totp/enable")
      .set("Authorization", `Bearer ${initialLogin.body.data.accessToken}`)
      .send({ code: generateTotpCode(setup.body.data.secret, new Date(Date.now() - 30_000)) });
    assert.equal(enabled.status, 200);

    const wrongPassword = await api
      .post("/api/v1/auth/totp/disable")
      .set("Authorization", `Bearer ${initialLogin.body.data.accessToken}`)
      .send({ password: "WrongPassword!", code: generateTotpCode(setup.body.data.secret) });
    assert.equal(wrongPassword.status, 401);
    const disabled = await api
      .post("/api/v1/auth/totp/disable")
      .set("Authorization", `Bearer ${initialLogin.body.data.accessToken}`)
      .send({ password: TEST_PASSWORD, code: enabled.body.data.recoveryCodes[0] });
    assert.equal(disabled.status, 200);
    assert.equal((await User.findById(admin._id).lean()).totpEnabled, false);
  });

  it("temporarily locks an account after repeated failed logins", async () => {
    const user = await createUser();
    const sentEmailCount = sentEmailBodies.length;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const failed = await login(user, "WrongPassword!");
      assert.equal(failed.status, 401);
    }

    const locked = await login(user);
    assert.equal(locked.status, 401);
    const stored = await User.findById(user._id).lean();
    assert.ok(stored.loginLockedUntil > new Date());
    assert.equal(
      sentEmailBodies
        .slice(sentEmailCount)
        .filter((message) => message.subject.includes("temporarily locked")).length,
      1,
    );
  });

  it("enforces an OTP resend cooldown per email and purpose", async () => {
    const user = await createUser();
    const first = await api.post("/api/v1/auth/forgot-password").send({ email: user.email });
    const second = await api.post("/api/v1/auth/forgot-password").send({ email: user.email });

    assert.equal(first.status, 200);
    assert.equal(second.status, 429);
  });

  it("allows an OTP to be consumed only once during concurrent reset requests", async () => {
    const user = await createUser();
    await setResetCode(user);
    const reset = () =>
      api.post("/api/v1/auth/reset-password").send({
        email: user.email,
        otp: "123456",
        newPassword: "NewPassword123!",
      });

    const results = await Promise.all([reset(), reset()]);
    assert.equal(results.filter((result) => result.status === 200).length, 1);
    assert.equal(results.filter((result) => result.status === 400).length, 1);
  });

  it("caps OTP attempts and does not accept a code after five failures", async () => {
    const user = await createUser();
    await setResetCode(user);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const failed = await api.post("/api/v1/auth/reset-password").send({
        email: user.email,
        otp: "999999",
        newPassword: "NewPassword123!",
      });
      assert.equal(failed.status, 400);
    }
    const exhausted = await api.post("/api/v1/auth/reset-password").send({
      email: user.email,
      otp: "123456",
      newPassword: "NewPassword123!",
    });
    assert.equal(exhausted.status, 400);
  });
});
