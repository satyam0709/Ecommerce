import cors from "cors";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import hpp from "hpp";
import { env } from "../config/env.js";
import { AppError } from "../lib/AppError.js";
import { requestMeta } from "../lib/requestId.js";
export const securityHeaders = helmet({
  // The API serves JSON only; the frontend owns its own content security policy.
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
  referrerPolicy: { policy: "no-referrer" },
});
const corsOptions = {
  origin(origin, callback) {
    if (!origin || env.CORS_ORIGINS.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new AppError("Origin is not allowed", 403, { code: "CORS_ORIGIN_DENIED" }));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "X-Request-Id",
    "X-Session-Id",
    "X-Order-Lookup-Token",
    "X-Installation-Token",
  ],
  exposedHeaders: ["X-Request-Id", "RateLimit", "RateLimit-Policy", "Retry-After"],
  maxAge: 86_400,
};
export const corsMiddleware = cors(corsOptions);
export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many requests. Please try again later.",
      code: "RATE_LIMITED",
      meta: requestMeta(req),
    });
  },
});
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? env.RATE_LIMIT_MAX : 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication requests. Please try again later.",
    code: "AUTH_RATE_LIMITED",
  },
});
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? env.RATE_LIMIT_MAX : 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: "Too many sign-in attempts. Please try again later.",
    code: "LOGIN_RATE_LIMITED",
  },
});
export const adminLoginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? env.RATE_LIMIT_MAX : 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: "Too many admin sign-in attempts. Please try again later.",
    code: "ADMIN_LOGIN_RATE_LIMITED",
  },
});
export const reviewRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? env.RATE_LIMIT_MAX : 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many review submissions. Please try again later.",
    code: "REVIEW_RATE_LIMITED",
  },
});
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const REFRESH_COOKIE = "ll_refresh";
/**
 * Rejects unsafe requests that carry a browser Origin outside the allowlist.
 * Requests without an Origin (server-to-server, CLI clients) are allowed;
 * cookie-authenticated browser requests always send one.
 */
export const verifyRequestOrigin = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  const origin = req.get("origin");
  if (!origin) {
    const hasRefreshCookie = (req.get("cookie") ?? "")
      .split(";")
      .some((cookie) => cookie.trim().startsWith(`${REFRESH_COOKIE}=`));
    if (hasRefreshCookie) {
      next(
        new AppError("Origin header is required for refresh-cookie requests", 403, {
          code: "ORIGIN_REQUIRED",
        }),
      );
      return;
    }
    next();
    return;
  }
  if (!env.CORS_ORIGINS.includes(origin)) {
    next(new AppError("Request origin is not allowed", 403, { code: "ORIGIN_NOT_ALLOWED" }));
    return;
  }
  next();
};
// hpp has no bundled types; the community typings describe it as a middleware factory.
export const httpParameterPollutionGuard = hpp();
