import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth, resolveUser } from "../middleware/auth.js";
import {
  adminLoginRateLimiter,
  authRateLimiter,
  loginRateLimiter,
} from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../lib/AppError.js";
import { ok } from "../lib/http.js";
import { parseTtl, signJwt, verifyJwt } from "../lib/jwt.js";
import { logger } from "../lib/logger.js";
import { generateOtp, hashPassword, verifyPassword } from "../lib/password.js";
import { disconnectSessionSockets, disconnectUserSockets } from "../lib/realtime.js";
import { sendTemplatedMail } from "../lib/mailer.js";
import { decryptSecret, encryptSecret } from "../lib/secrets.js";
import { OtpRateLimit, OtpToken, Session, User } from "../models/identity.js";
import { mergeGuestCart } from "../services/cart.js";
import { verifyGoogleIdToken } from "../services/google-auth.js";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  matchingTotpStep,
  normalizeRecoveryCode,
  recoveryCodeHash,
} from "../services/totp.js";
export const authRouter = Router();
const email = z.email().transform((value) => value.toLowerCase());
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");
const REFRESH_COOKIE = "ll_refresh";
const refreshTtl = (rememberMe) => (rememberMe ? env.JWT_REFRESH_TTL : "1d");
const sessionExpiry = (rememberMe) =>
  new Date(Date.now() + parseTtl(refreshTtl(rememberMe)) * 1000);

function tokensFor(user, sessionId, rememberMe = false) {
  const payload = { sub: String(user._id), role: user.role, email: user.email };
  return {
    accessToken: signJwt(
      { ...payload, sid: String(sessionId), jti: randomUUID(), type: "access" },
      env.JWT_SECRET,
      env.JWT_ACCESS_TTL,
    ),
    refreshToken: signJwt(
      { ...payload, sid: String(sessionId), jti: randomUUID(), type: "refresh", rememberMe },
      env.JWT_SECRET,
      refreshTtl(rememberMe),
    ),
  };
}

async function createSession(user, req, rememberMe = false) {
  const session = new Session({
    userId: user._id,
    familyId: randomUUID(),
    rememberMe,
    userAgent: String(req.get("user-agent") ?? "").slice(0, 512),
    ip: String(req.ip ?? "").slice(0, 128),
    expiresAt: sessionExpiry(rememberMe),
  });
  const tokens = tokensFor(user, session._id, rememberMe);
  session.refreshTokenHash = await hashPassword(tokens.refreshToken);
  await session.save();
  return tokens;
}

function appendRefreshCookie(res, token, rememberMe = false) {
  const sameSite = env.AUTH_REFRESH_COOKIE_SAME_SITE;
  const secure = env.NODE_ENV === "production" || sameSite === "none";
  const attributes = [
    `${REFRESH_COOKIE}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/api/v1/auth",
    `SameSite=${sameSite[0].toUpperCase()}${sameSite.slice(1)}`,
    ...(rememberMe ? [`Max-Age=${parseTtl(env.JWT_REFRESH_TTL)}`] : []),
    ...(secure ? ["Secure"] : []),
  ];
  res.append("Set-Cookie", attributes.join("; "));
}

function clearRefreshCookie(res) {
  const sameSite = env.AUTH_REFRESH_COOKIE_SAME_SITE;
  const secure = env.NODE_ENV === "production" || sameSite === "none";
  res.append(
    "Set-Cookie",
    [
      `${REFRESH_COOKIE}=`,
      "HttpOnly",
      "Path=/api/v1/auth",
      `SameSite=${sameSite[0].toUpperCase()}${sameSite.slice(1)}`,
      "Max-Age=0",
      "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
      ...(secure ? ["Secure"] : []),
    ].join("; "),
  );
}

function readCookie(req, name) {
  const cookie = req
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  const raw = cookie?.slice(name.length + 1) || null;
  if (!raw) {
    return null;
  }
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

function requestRefreshToken(req) {
  return env.AUTH_REFRESH_COOKIE ? readCookie(req, REFRESH_COOKIE) : req.body.refreshToken || null;
}

function responseTokens(res, tokens, rememberMe = false) {
  if (env.AUTH_REFRESH_COOKIE) {
    appendRefreshCookie(res, tokens.refreshToken, rememberMe);
    return { accessToken: tokens.accessToken };
  }
  return tokens;
}

async function revokeSessions(userId) {
  await Session.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

async function issueOtp(identifier, channel, purpose) {
  const now = new Date();
  const nextAllowedAt = new Date(now.getTime() + env.OTP_RESEND_COOLDOWN_SECONDS * 1000);
  try {
    await OtpRateLimit.findOneAndUpdate(
      { identifier, purpose, nextAllowedAt: { $lte: now } },
      {
        $set: {
          nextAllowedAt,
          expiresAt: new Date(nextAllowedAt.getTime() + 24 * 60 * 60 * 1000),
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error?.code === 11000) {
      throw AppError.tooManyRequests("Please wait before requesting another verification code");
    }
    throw error;
  }
  const code = generateOtp();
  await OtpToken.deleteMany({ identifier, purpose });
  await OtpToken.create({
    identifier,
    channel,
    purpose,
    codeHash: await hashPassword(code),
    expiresAt: new Date(Date.now() + env.OTP_TTL_MINUTES * 60_000),
  });
  return code;
}
async function consumeOtp(identifier, purpose, code) {
  const now = new Date();
  const record = await OtpToken.findOne({
    identifier,
    purpose,
    usedAt: null,
    expiresAt: { $gt: now },
    attempts: { $lt: 5 },
  }).sort({ createdAt: -1 });
  if (!record) {
    throw AppError.badRequest("This code is invalid or has expired");
  }
  if (!(await verifyPassword(code, record.codeHash))) {
    await OtpToken.updateOne(
      {
        _id: record._id,
        usedAt: null,
        expiresAt: { $gt: now },
        attempts: { $lt: 5 },
      },
      { $inc: { attempts: 1 } },
    );
    throw AppError.badRequest("Incorrect verification code");
  }
  const consumed = await OtpToken.findOneAndUpdate(
    {
      _id: record._id,
      codeHash: record.codeHash,
      usedAt: null,
      expiresAt: { $gt: now },
      attempts: { $lt: 5 },
    },
    { $set: { usedAt: now }, $inc: { attempts: 1 } },
    { returnDocument: "after" },
  );
  if (!consumed) {
    throw AppError.badRequest("This code is invalid or has expired");
  }
}

async function recordLoginFailure(user) {
  const updated = await User.findByIdAndUpdate(
    user._id,
    { $inc: { loginFailures: 1 } },
    {
      returnDocument: "after",
    },
  );
  if (!updated || updated.loginFailures < env.LOGIN_MAX_ATTEMPTS) {
    return;
  }
  const now = new Date();
  const locked = await User.findOneAndUpdate(
    { _id: user._id, loginLockAlertAt: null },
    {
      $set: {
        loginLockedUntil: new Date(now.getTime() + env.LOGIN_LOCK_MINUTES * 60_000),
        loginLockAlertAt: now,
      },
    },
    { returnDocument: "after" },
  );
  if (locked) {
    try {
      await sendTemplatedMail("security_login_lockout", user.email, {
        name: user.name,
        lockedUntil: locked.loginLockedUntil.toISOString(),
      });
    } catch (error) {
      logger.error(
        { err: error, userId: String(user._id) },
        "Failed to send login lockout notification",
      );
    }
  }
}

const loginBody = validate({
  body: z.object({
    identifier: z.string().min(3),
    password: z.string().min(1).max(128),
    rememberMe: z.boolean().default(false),
    totpCode: z.string().trim().min(6).max(32).optional(),
  }),
});

async function authenticate(req, res, adminOnly) {
  const identifier = req.body.identifier.toLowerCase();
  let user = await User.findOne({ $or: [{ email: identifier }, { mobile: identifier }] }).select(
    "+totpSecret +totpRecoveryCodeHashes",
  );
  if (!user) {
    throw AppError.unauthorized("Invalid credentials");
  }

  if (user.loginLockedUntil && user.loginLockedUntil <= new Date()) {
    user = await User.findByIdAndUpdate(
      user._id,
      { $set: { loginFailures: 0, loginLockedUntil: null, loginLockAlertAt: null } },
      { returnDocument: "after" },
    );
  }
  if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
    throw AppError.unauthorized("Invalid credentials");
  }

  if (!(await verifyPassword(req.body.password, user.passwordHash))) {
    await recordLoginFailure(user);
    throw AppError.unauthorized("Invalid credentials");
  }
  if (user.status === "blocked" || !user.isActive) {
    throw AppError.unauthorized("Invalid credentials");
  }
  const isAdminRole = ["staff", "manager", "admin", "superadmin", "viewer"].includes(user.role);
  const allowedRole = adminOnly ? isAdminRole : isAdminRole || user.role === "customer";
  if (!allowedRole) {
    throw AppError.unauthorized("Invalid credentials");
  }
  if (!user.isVerified) {
    throw AppError.forbidden("Please verify your email before signing in");
  }
  if (user.totpEnabled) {
    if (!req.body.totpCode) {
      await recordLoginFailure(user);
      throw new AppError("Enter your two-factor authenticator or recovery code", 401, {
        code: "TOTP_REQUIRED",
      });
    }
    if (!(await verifyAndConsumeTotp(user, req.body.totpCode))) {
      await recordLoginFailure(user);
      throw AppError.unauthorized("Invalid credentials");
    }
  }

  const now = new Date();
  await User.updateOne(
    { _id: user._id },
    {
      $set: { lastLoginAt: now, loginFailures: 0, loginLockedUntil: null, loginLockAlertAt: null },
    },
  );
  const tokens = await createSession(user, req, req.body.rememberMe);
  await mergeGuestCart(user._id, req.get("x-session-id"));
  const resolvedUser = await resolveUser(tokens.accessToken);
  const data = {
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
      avatar: user.avatar,
      permissions: resolvedUser.permissions,
    },
    ...responseTokens(res, tokens, req.body.rememberMe),
    rememberMe: req.body.rememberMe,
  };
  ok(res, req, data, "Signed in successfully");
}

function assertTotpEligible(user) {
  if (!["staff", "manager", "admin", "superadmin"].includes(user?.role)) {
    throw AppError.forbidden("Two-factor authentication is available only for admin accounts");
  }
}

async function verifyAndConsumeTotp(user, code) {
  const normalized = String(code ?? "").trim();
  if (/^\d{6}$/u.test(normalized) && user.totpSecret) {
    const secret = decryptSecret(user.totpSecret);
    const step = matchingTotpStep(secret, normalized);
    if (step !== null) {
      const claimed = await User.updateOne(
        {
          _id: user._id,
          totpEnabled: true,
          $or: [{ totpLastUsedStep: null }, { totpLastUsedStep: { $lt: step } }],
        },
        { $set: { totpLastUsedStep: step } },
      );
      if (claimed.modifiedCount === 1) {
        return true;
      }
    }
  }
  const recoveryCode = normalizeRecoveryCode(normalized);
  if (!/^[A-F0-9]{20}$/u.test(recoveryCode)) {
    return false;
  }
  const claimed = await User.findOneAndUpdate(
    {
      _id: user._id,
      totpEnabled: true,
      totpRecoveryCodeHashes: recoveryCodeHash(recoveryCode),
    },
    { $pull: { totpRecoveryCodeHashes: recoveryCodeHash(recoveryCode) } },
  );
  return Boolean(claimed);
}

authRouter.post(
  "/register",
  validate({
    body: z.object({
      name: z.string().min(2),
      email,
      mobile: z.string().min(8).max(15).optional(),
      password,
    }),
  }),
  async (req, res) => {
    const exists = await User.findOne({ email: req.body.email }).lean();
    if (exists) {
      throw AppError.conflict("An account with this email already exists");
    }
    if (req.body.mobile) {
      const mobileTaken = await User.findOne({ mobile: req.body.mobile }).lean();
      if (mobileTaken) {
        throw AppError.conflict("This mobile number is already registered");
      }
    }
    const user = await User.create({
      ...req.body,
      passwordHash: await hashPassword(req.body.password),
      role: "customer",
    });
    const code = await issueOtp(user.email, "email", "verify");
    await sendTemplatedMail("registration", user.email, { name: user.name, otp: code });
    const tokens = await createSession(user, req);
    ok(
      res,
      req,
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          isVerified: false,
        },
        ...responseTokens(res, tokens),
      },
      "Account created. Check your email for a verification code.",
      201,
    );
  },
);
authRouter.post(
  "/verify-email",
  validate({ body: z.object({ email, otp: z.string().min(4).max(8) }) }),
  async (req, res) => {
    await consumeOtp(req.body.email, "verify", req.body.otp);
    const user = await User.findOneAndUpdate(
      { email: req.body.email },
      { isVerified: true, verificationToken: null },
      { returnDocument: "after" },
    );
    if (!user) {
      throw AppError.notFound("Account not found");
    }
    await mergeGuestCart(user._id, req.get("x-session-id"));
    ok(res, req, { id: String(user._id), isVerified: true }, "Email verified successfully");
  },
);
authRouter.post(
  "/resend-otp",
  validate({ body: z.object({ email, purpose: z.enum(["verify", "reset"]).default("verify") }) }),
  async (req, res) => {
    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      ok(res, req, { sent: true }, "If the account is eligible, a code has been sent");
      return;
    }
    const code = await issueOtp(req.body.email, "email", req.body.purpose);
    await sendTemplatedMail(
      req.body.purpose === "reset" ? "password_reset" : "verification",
      user.email,
      {
        name: user.name,
        otp: code,
      },
    );
    ok(res, req, { sent: true }, "Verification code sent");
  },
);
authRouter.post("/login", loginRateLimiter, loginBody, (req, res) => authenticate(req, res, false));
authRouter.post("/admin/login", adminLoginRateLimiter, loginBody, (req, res) =>
  authenticate(req, res, true),
);
authRouter.get("/totp", requireAuth, async (req, res) => {
  const user = await User.findById(req.user?.id).lean();
  if (!user) {
    throw AppError.notFound("Account not found");
  }
  assertTotpEligible(user);
  ok(res, req, { enabled: user.totpEnabled === true });
});
authRouter.post(
  "/totp/setup",
  requireAuth,
  authRateLimiter,
  validate({ body: z.object({ password: z.string().min(1).max(128) }) }),
  async (req, res) => {
    const user = await User.findById(req.user?.id).select(
      "+totpPendingSecret +totpPendingExpiresAt",
    );
    if (!user) {
      throw AppError.notFound("Account not found");
    }
    assertTotpEligible(user);
    if (!(await verifyPassword(req.body.password, user.passwordHash))) {
      throw AppError.unauthorized("Current password is incorrect");
    }
    if (user.totpEnabled) {
      throw AppError.conflict("Two-factor authentication is already enabled");
    }
    const secret = generateTotpSecret();
    const expiresAt = new Date(Date.now() + 10 * 60_000);
    user.totpPendingSecret = encryptSecret(secret);
    user.totpPendingExpiresAt = expiresAt;
    await user.save();
    const issuer = "Loom & Line Admin";
    const label = encodeURIComponent(`${issuer}:${user.email}`);
    const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
    ok(res, req, { secret, otpauthUrl, expiresAt }, "Scan the authenticator secret and confirm");
  },
);
authRouter.post(
  "/totp/enable",
  requireAuth,
  authRateLimiter,
  validate({ body: z.object({ code: z.string().trim().min(6).max(32) }) }),
  async (req, res) => {
    const user = await User.findById(req.user?.id).select(
      "+totpPendingSecret +totpPendingExpiresAt",
    );
    if (!user) {
      throw AppError.notFound("Account not found");
    }
    assertTotpEligible(user);
    if (
      user.totpEnabled ||
      !user.totpPendingSecret ||
      !user.totpPendingExpiresAt ||
      user.totpPendingExpiresAt <= new Date()
    ) {
      throw AppError.conflict("Start a new two-factor setup before confirming");
    }
    const secret = decryptSecret(user.totpPendingSecret);
    const step = matchingTotpStep(secret, req.body.code);
    if (step === null) {
      throw AppError.badRequest("Authenticator code is invalid");
    }
    const recoveryCodes = generateRecoveryCodes();
    const enabled = await User.findOneAndUpdate(
      {
        _id: user._id,
        totpEnabled: { $ne: true },
        totpPendingSecret: user.totpPendingSecret,
        totpPendingExpiresAt: { $gt: new Date() },
      },
      {
        $set: {
          totpEnabled: true,
          totpSecret: user.totpPendingSecret,
          totpLastUsedStep: step,
          totpRecoveryCodeHashes: recoveryCodes.map(recoveryCodeHash),
        },
        $unset: { totpPendingSecret: "", totpPendingExpiresAt: "" },
      },
      { returnDocument: "after" },
    );
    if (!enabled) {
      throw AppError.conflict("Two-factor setup expired or was already completed");
    }
    ok(
      res,
      req,
      { enabled: true, recoveryCodes },
      "Two-factor authentication enabled. Save your recovery codes now.",
    );
  },
);
authRouter.delete("/totp/setup", requireAuth, async (req, res) => {
  const user = await User.findById(req.user?.id).lean();
  if (!user) {
    throw AppError.notFound("Account not found");
  }
  assertTotpEligible(user);
  await User.updateOne(
    { _id: user._id, totpEnabled: { $ne: true } },
    { $unset: { totpPendingSecret: "", totpPendingExpiresAt: "" } },
  );
  ok(res, req, { cancelled: true }, "Two-factor setup cancelled");
});
authRouter.post(
  "/totp/disable",
  requireAuth,
  authRateLimiter,
  validate({
    body: z.object({
      password: z.string().min(1).max(128),
      code: z.string().trim().min(6).max(32),
    }),
  }),
  async (req, res) => {
    const user = await User.findById(req.user?.id).select("+totpSecret +totpRecoveryCodeHashes");
    if (!user) {
      throw AppError.notFound("Account not found");
    }
    assertTotpEligible(user);
    if (!user.totpEnabled) {
      throw AppError.conflict("Two-factor authentication is not enabled");
    }
    if (!(await verifyPassword(req.body.password, user.passwordHash))) {
      throw AppError.unauthorized("Current password is incorrect");
    }
    if (!(await verifyAndConsumeTotp(user, req.body.code))) {
      throw AppError.unauthorized("Authenticator or recovery code is invalid");
    }
    await User.updateOne(
      { _id: user._id, totpEnabled: true },
      {
        $set: { totpEnabled: false, totpLastUsedStep: null, totpRecoveryCodeHashes: [] },
        $unset: {
          totpSecret: "",
          totpPendingSecret: "",
          totpPendingExpiresAt: "",
        },
      },
    );
    ok(res, req, { enabled: false }, "Two-factor authentication disabled");
  },
);
authRouter.post(
  "/refresh",
  validate({ body: z.object({ refreshToken: z.string().min(10).optional() }) }),
  async (req, res) => {
    const refreshToken = requestRefreshToken(req);
    const reject = (message) => {
      if (env.AUTH_REFRESH_COOKIE) {
        clearRefreshCookie(res);
      }
      throw AppError.unauthorized(message);
    };
    if (!refreshToken) {
      return reject("Refresh token is required");
    }
    let payload;
    try {
      payload = verifyJwt(refreshToken, env.JWT_SECRET);
    } catch {
      return reject("Invalid refresh token");
    }
    if (payload.type !== "refresh" || !payload.sid || !payload.sub) {
      return reject("Invalid token type");
    }
    const session = await Session.findOne({ _id: payload.sid, userId: payload.sub });
    const user = await User.findById(payload.sub);
    if (
      !user ||
      user.status === "blocked" ||
      !user.isActive ||
      (user.role === "customer" && !user.isVerified) ||
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date()
    ) {
      return reject("Refresh token has been revoked");
    }
    if (!(await verifyPassword(refreshToken, session.refreshTokenHash))) {
      await Session.updateMany(
        { userId: user._id, familyId: session.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      return reject("Refresh token reuse detected");
    }
    const tokens = tokensFor(user, session._id, session.rememberMe);
    const refreshTokenHash = await hashPassword(tokens.refreshToken);
    const rotated = await Session.findOneAndUpdate(
      {
        _id: session._id,
        refreshTokenHash: session.refreshTokenHash,
        generation: session.generation,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          refreshTokenHash,
          lastUsedAt: new Date(),
          expiresAt: sessionExpiry(session.rememberMe),
        },
        $inc: { generation: 1 },
      },
      { returnDocument: "after" },
    );
    if (!rotated) {
      await Session.updateMany(
        { userId: user._id, familyId: session.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      return reject("Refresh token reuse detected");
    }
    ok(res, req, responseTokens(res, tokens, session.rememberMe), "Token refreshed");
  },
);
authRouter.post(
  "/google",
  authRateLimiter,
  validate({
    body: z.object({
      idToken: z.string().min(1).max(8192),
    }),
  }),
  async (req, res) => {
    const profile = await verifyGoogleIdToken(req.body.idToken, env.GOOGLE_CLIENT_ID);
    let user = await User.findOne({ googleId: profile.googleId });
    if (!user) {
      user = await User.findOne({ email: profile.email });
    }
    if (!user) {
      try {
        user = await User.create({
          name: profile.name,
          email: profile.email,
          googleId: profile.googleId,
          avatar: profile.avatar,
          isVerified: true,
          passwordHash: "",
          role: "customer",
        });
      } catch (error) {
        if (error?.code !== 11000) {
          throw error;
        }
        user = await User.findOne({ googleId: profile.googleId });
        if (!user) {
          user = await User.findOne({ email: profile.email });
        }
        if (!user) {
          throw error;
        }
      }
    }
    if (user.role !== "customer" || user.status === "blocked" || !user.isActive) {
      throw AppError.unauthorized("Invalid Google credential");
    }
    if (user.googleId && user.googleId !== profile.googleId) {
      throw AppError.unauthorized("Invalid Google credential");
    }
    let profileChanged = false;
    if (!user.googleId) {
      user.googleId = profile.googleId;
      profileChanged = true;
    }
    if (!user.isVerified) {
      user.isVerified = true;
      profileChanged = true;
    }
    if (!user.avatar && profile.avatar) {
      user.avatar = profile.avatar;
      profileChanged = true;
    }
    if (!user.name?.trim()) {
      user.name = profile.name;
      profileChanged = true;
    }
    if (profileChanged) {
      await user.save();
    }
    const tokens = await createSession(user, req);
    await mergeGuestCart(user._id, req.get("x-session-id"));
    ok(res, req, {
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        mobile: user.mobile,
        mobileVerified: user.mobileVerified,
        avatar: user.avatar,
        addresses: user.addresses,
      },
      ...responseTokens(res, tokens),
    });
  },
);
authRouter.post("/mobile/send-otp", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    throw AppError.notFound("User not found");
  }
  if (!user.mobile) {
    throw AppError.badRequest("Add a mobile number to your profile first");
  }
  if (user.mobileVerified) {
    ok(res, req, { verified: true }, "Mobile number is already verified");
    return;
  }
  const code = generateOtp();
  await OtpToken.deleteMany({ identifier: user.mobile, purpose: "verify" });
  await OtpToken.create({
    identifier: user.mobile,
    channel: "sms",
    purpose: "verify",
    codeHash: await hashPassword(code),
    expiresAt: new Date(Date.now() + env.OTP_TTL_MINUTES * 60_000),
  });
  ok(res, req, { sent: true }, "Mobile verification code generated");
});

authRouter.post(
  "/mobile/verify",
  requireAuth,
  validate({ body: z.object({ otp: z.string().min(4).max(12) }) }),
  async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) {
      throw AppError.notFound("User not found");
    }
    if (!user.mobile) {
      throw AppError.badRequest("No mobile number on profile");
    }
    const token = await OtpToken.findOne({
      identifier: user.mobile,
      channel: "sms",
      purpose: "verify",
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });
    if (!token || !(await verifyPassword(req.body.otp, token.codeHash))) {
      throw AppError.badRequest("Invalid or expired verification code");
    }
    token.usedAt = new Date();
    await token.save();
    user.mobileVerified = true;
    await user.save();
    ok(res, req, { mobileVerified: true }, "Mobile number verified");
  },
);

authRouter.post("/forgot-password", validate({ body: z.object({ email }) }), async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) {
    ok(res, req, { sent: true }, "If that email exists, a reset code has been sent");
    return;
  }
  const code = await issueOtp(user.email, "email", "reset");
  await sendTemplatedMail("password_reset", user.email, { name: user.name, otp: code });
  ok(res, req, { sent: true }, "If that email exists, a reset code has been sent");
});
authRouter.post(
  "/reset-password",
  validate({
    body: z.object({ email, otp: z.string().min(4).max(8), newPassword: password }),
  }),
  async (req, res) => {
    await consumeOtp(req.body.email, "reset", req.body.otp);
    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      throw AppError.notFound("Account not found");
    }
    user.passwordHash = await hashPassword(req.body.newPassword);
    user.loginFailures = 0;
    user.loginLockedUntil = null;
    user.loginLockAlertAt = null;
    await user.save();
    await revokeSessions(user._id);
    if (env.AUTH_REFRESH_COOKIE) {
      clearRefreshCookie(res);
    }
    ok(res, req, { reset: true }, "Password updated. Please sign in.");
  },
);
authRouter.patch(
  "/password",
  requireAuth,
  validate({
    body: z.object({ currentPassword: z.string().min(1), newPassword: password }),
  }),
  async (req, res) => {
    const user = await User.findById(req.user?.id);
    if (!user || !(await verifyPassword(req.body.currentPassword, user.passwordHash))) {
      throw AppError.unauthorized("Current password is incorrect");
    }
    user.passwordHash = await hashPassword(req.body.newPassword);
    user.loginFailures = 0;
    user.loginLockedUntil = null;
    user.loginLockAlertAt = null;
    await user.save();
    await revokeSessions(user._id);
    if (env.AUTH_REFRESH_COOKIE) {
      clearRefreshCookie(res);
    }
    ok(res, req, { changed: true }, "Password changed. Please sign in again.");
  },
);
authRouter.post(
  "/logout",
  validate({ body: z.object({ refreshToken: z.string().min(10).optional() }) }),
  async (req, res) => {
    const refreshToken = requestRefreshToken(req);
    if (refreshToken) {
      try {
        const payload = verifyJwt(refreshToken, env.JWT_SECRET);
        if (payload.type === "refresh" && payload.sid && payload.sub) {
          await Session.findOneAndUpdate(
            { _id: payload.sid, userId: payload.sub, revokedAt: null },
            { $set: { revokedAt: new Date() } },
          );
          await disconnectSessionSockets(payload.sid, "logout");
        }
      } catch {
        // Invalid or expired tokens are already unusable.
      }
    }
    if (env.AUTH_REFRESH_COOKIE) {
      clearRefreshCookie(res);
    }
    ok(res, req, { loggedOut: true });
  },
);
authRouter.post("/logout-all", requireAuth, async (req, res) => {
  await revokeSessions(req.user?.id);
  await disconnectUserSockets(req.user?.id, "logout_all");
  if (env.AUTH_REFRESH_COOKIE) {
    clearRefreshCookie(res);
  }
  ok(res, req, { loggedOut: true }, "Signed out from all devices");
});
authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user?.id).lean();
  if (!user) {
    throw AppError.notFound("Account not found");
  }
  ok(res, req, {
    id: String(user._id),
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    isVerified: user.isVerified,
    mobileVerified: user.mobileVerified,
    avatar: user.avatar,
    addresses: user.addresses,
    status: user.status,
    permissions: req.user?.permissions ?? [],
  });
});
authRouter.get("/sessions", requireAuth, async (req, res) => {
  const sessions = await Session.find({
    userId: req.user?.id,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select("-refreshTokenHash -familyId -generation")
    .sort({ lastUsedAt: -1 })
    .limit(50)
    .lean();
  ok(
    res,
    req,
    sessions.map((session) => ({
      id: String(session._id),
      userAgent: session.userAgent,
      ip: session.ip,
      createdAt: session.createdAt,
      lastUsedAt: session.lastUsedAt,
      expiresAt: session.expiresAt,
      current: String(session._id) === req.user?.sessionId,
    })),
  );
});
authRouter.delete(
  "/sessions/:id",
  requireAuth,
  validate({ params: z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }) }),
  async (req, res) => {
    const session = await Session.findOneAndUpdate(
      { _id: req.params.id, userId: req.user?.id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { returnDocument: "before" },
    );
    if (!session) {
      throw AppError.notFound("Session not found");
    }
    if (String(session._id) === req.user?.sessionId && env.AUTH_REFRESH_COOKIE) {
      clearRefreshCookie(res);
    }
    await disconnectSessionSockets(session._id, "session_revoked");
    ok(res, req, { revoked: true }, "Session signed out");
  },
);
authRouter.patch(
  "/me",
  requireAuth,
  validate({
    body: z.object({
      name: z.string().min(2).optional(),
      mobile: z.string().optional(),
      avatar: z.string().optional(),
    }),
  }),
  async (req, res) => {
    const user = await User.findByIdAndUpdate(req.user?.id, req.body, {
      returnDocument: "after",
      runValidators: true,
    });
    ok(res, req, {
      id: String(user?._id),
      name: user?.name,
      email: user?.email,
      mobile: user?.mobile,
      avatar: user?.avatar,
    });
  },
);
const addressSchema = z.object({
  label: z.string().default("Home"),
  fullName: z.string().min(2),
  phone: z.string().min(8),
  line1: z.string().min(2),
  line2: z.string().default(""),
  city: z.string().min(1),
  state: z.string().min(1),
  postalCode: z.string().min(3),
  country: z.string().default("India"),
  isDefault: z.boolean().default(false),
});
authRouter.post("/addresses", requireAuth, validate({ body: addressSchema }), async (req, res) => {
  const user = await User.findById(req.user?.id);
  if (!user) {
    throw AppError.notFound("Account not found");
  }
  if (req.body.isDefault) {
    user.addresses.forEach((address) => {
      address.isDefault = false;
    });
  }
  user.addresses.push(req.body);
  await user.save();
  ok(res, req, user.addresses, "Address saved", 201);
});
authRouter.patch(
  "/addresses/:id",
  requireAuth,
  validate({ body: addressSchema.partial() }),
  async (req, res) => {
    const user = await User.findById(req.user?.id);
    const address = user?.addresses.id(req.params.id);
    if (!user || !address) {
      throw AppError.notFound("Address not found");
    }
    if (req.body.isDefault) {
      user.addresses.forEach((item) => {
        item.isDefault = false;
      });
    }
    Object.assign(address, req.body);
    await user.save();
    ok(res, req, user.addresses, "Address updated");
  },
);
authRouter.delete("/addresses/:id", requireAuth, async (req, res) => {
  const user = await User.findById(req.user?.id);
  const address = user?.addresses.id(req.params.id);
  if (!user || !address) {
    throw AppError.notFound("Address not found");
  }
  address.deleteOne();
  await user.save();
  ok(res, req, user.addresses, "Address removed");
});
