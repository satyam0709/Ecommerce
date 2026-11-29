import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../lib/AppError.js";
import { ok } from "../lib/http.js";
import { signJwt, verifyJwt } from "../lib/jwt.js";
import { generateOtp, hashPassword, verifyPassword } from "../lib/password.js";
import { sendTemplatedMail } from "../lib/mailer.js";
import { OtpToken, User } from "../models/identity.js";
import { verifyGoogleIdToken } from "../services/google-auth.js";
export const authRouter = Router();
const email = z.email().transform((value) => value.toLowerCase());
const password = z.string().min(8, "Password must be at least 8 characters");
function tokensFor(user, rememberMe = false) {
  const payload = { sub: String(user._id), role: user.role, email: user.email };
  return {
    accessToken: signJwt({ ...payload, type: "access" }, env.JWT_SECRET, env.JWT_ACCESS_TTL),
    refreshToken: signJwt(
      { ...payload, type: "refresh", rememberMe },
      env.JWT_SECRET,
      rememberMe ? env.JWT_REFRESH_TTL : "1d",
    ),
  };
}
async function issueOtp(identifier, channel, purpose) {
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
  const record = await OtpToken.findOne({ identifier, purpose }).sort({ createdAt: -1 });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now() || record.attempts >= 5) {
    throw AppError.badRequest("This code is invalid or has expired");
  }
  record.attempts += 1;
  await record.save();
  if (!(await verifyPassword(code, record.codeHash))) {
    throw AppError.badRequest("Incorrect verification code");
  }
  record.usedAt = new Date();
  await record.save();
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
    const tokens = tokensFor(user);
    user.refreshTokenHash = await hashPassword(tokens.refreshToken);
    await user.save();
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
        ...tokens,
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
    ok(res, req, { id: String(user._id), isVerified: true }, "Email verified successfully");
  },
);
authRouter.post(
  "/resend-otp",
  validate({ body: z.object({ email, purpose: z.enum(["verify", "reset"]).default("verify") }) }),
  async (req, res) => {
    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      throw AppError.notFound("Account not found");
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
authRouter.post(
  "/login",
  validate({
    body: z.object({
      identifier: z.string().min(3),
      password: z.string().min(1),
      rememberMe: z.boolean().default(false),
    }),
  }),
  async (req, res) => {
    const identifier = req.body.identifier.toLowerCase();
    const user = await User.findOne({ $or: [{ email: identifier }, { mobile: identifier }] });
    if (!user || !(await verifyPassword(req.body.password, user.passwordHash))) {
      throw AppError.unauthorized("Invalid credentials");
    }
    if (user.status === "blocked" || !user.isActive) {
      throw AppError.forbidden("This account has been deactivated");
    }
    if (!user.isVerified) {
      throw AppError.forbidden("Please verify your email before signing in");
    }
    const tokens = tokensFor(user, req.body.rememberMe);
    user.refreshTokenHash = await hashPassword(tokens.refreshToken);
    user.lastLoginAt = new Date();
    await user.save();
    ok(
      res,
      req,
      {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
          avatar: user.avatar,
        },
        ...tokens,
        rememberMe: req.body.rememberMe,
      },
      "Signed in successfully",
    );
  },
);
authRouter.post(
  "/refresh",
  validate({ body: z.object({ refreshToken: z.string().min(10) }) }),
  async (req, res) => {
    let payload;
    try {
      payload = verifyJwt(req.body.refreshToken, env.JWT_SECRET);
    } catch {
      throw AppError.unauthorized("Invalid refresh token");
    }
    if (payload.type !== "refresh") {
      throw AppError.unauthorized("Invalid token type");
    }
    const user = await User.findById(payload.sub);
    if (
      !user ||
      user.status === "blocked" ||
      !user.isActive ||
      (user.role === "customer" && !user.isVerified) ||
      !user.refreshTokenHash ||
      !(await verifyPassword(req.body.refreshToken, user.refreshTokenHash))
    ) {
      throw AppError.unauthorized("Refresh token has been revoked");
    }
    const tokens = tokensFor(user, payload.rememberMe === true);
    user.refreshTokenHash = await hashPassword(tokens.refreshToken);
    await user.save();
    ok(res, req, tokens, "Token refreshed");
  },
);
authRouter.post(
  "/google",
  validate({
    body: z.object({
      idToken: z.string().min(1).max(8192),
    }),
  }),
  async (req, res) => {
    const profile = await verifyGoogleIdToken(req.body.idToken, env.GOOGLE_CLIENT_ID);
    let user = await User.findOne({
      $or: [{ googleId: profile.googleId }, { email: profile.email }],
    });
    if (!user) {
      user = await User.create({
        name: profile.name,
        email: profile.email,
        googleId: profile.googleId,
        isVerified: true,
        passwordHash: "",
        role: "customer",
      });
    } else if (!user.googleId) {
      user.googleId = profile.googleId;
      user.isVerified = true;
      await user.save();
    }
    if (user.status === "blocked" || !user.isActive) {
      throw AppError.forbidden("This account has been deactivated");
    }
    const tokens = tokensFor(user);
    user.refreshTokenHash = await hashPassword(tokens.refreshToken);
    await user.save();
    ok(res, req, {
      user: { id: String(user._id), name: user.name, email: user.email, role: user.role },
      ...tokens,
    });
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
  validate({ body: z.object({ email, otp: z.string().min(4), newPassword: password }) }),
  async (req, res) => {
    await consumeOtp(req.body.email, "reset", req.body.otp);
    const user = await User.findOne({ email: req.body.email });
    if (!user) {
      throw AppError.notFound("Account not found");
    }
    user.passwordHash = await hashPassword(req.body.newPassword);
    user.refreshTokenHash = null;
    await user.save();
    ok(res, req, { reset: true }, "Password updated. Please sign in.");
  },
);
authRouter.post(
  "/logout",
  validate({ body: z.object({ refreshToken: z.string().optional() }) }),
  async (req, res) => {
    if (req.body.refreshToken) {
      try {
        const payload = verifyJwt(req.body.refreshToken, env.JWT_SECRET);
        if (payload.type === "refresh") {
          const user = await User.findById(payload.sub);
          if (
            user?.refreshTokenHash &&
            (await verifyPassword(req.body.refreshToken, user.refreshTokenHash))
          ) {
            user.refreshTokenHash = null;
            await user.save();
          }
        }
      } catch {
        // Invalid or expired tokens are already unusable.
      }
    }
    ok(res, req, { loggedOut: true });
  },
);
authRouter.post("/logout-all", requireAuth, async (req, res) => {
  await User.findByIdAndUpdate(req.user?.id, { refreshTokenHash: null });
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
  });
});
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
