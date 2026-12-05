import dotenv from "dotenv";
import { z } from "zod";
if (process.env.NODE_ENV !== "test") {
  dotenv.config({ quiet: true });
}

const optionalBoolean = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === "") {
      return undefined;
    }
    if (typeof value === "boolean") {
      return String(value);
    }
    return String(value).trim().toLowerCase();
  },
  z
    .enum(["true", "false", "1", "0"])
    .transform((value) => value === "true" || value === "1")
    .optional(),
);
const optionalValue = (schema) =>
  z.preprocess((value) => (value === "" || value === null ? undefined : value), schema.optional());

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().min(1).default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:3000")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      )
      .pipe(z.array(z.url()).min(1, "At least one allowed origin is required"))
      .transform((origins) => origins.map((origin) => new URL(origin).origin)),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60_000).default(10_000),
    // Authentication
    JWT_SECRET: z
      .string()
      .min(16, "JWT_SECRET must be at least 16 characters")
      .default("loomline-development-secret-change-me"),
    JWT_ACCESS_TTL: z.string().default("15m"),
    JWT_REFRESH_TTL: z.string().default("30d"),
    OTP_TTL_MINUTES: z.coerce.number().int().min(1).default(10),
    OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(30).max(3600).default(60),
    LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(20).default(5),
    LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    AUTH_REFRESH_COOKIE: optionalBoolean.default(true),
    AUTH_REFRESH_COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax"),
    // Uploads
    UPLOAD_DIR: z.string().default("uploads"),
    MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(25).default(5),
    // Optional integrations (configured in the admin panel as well)
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: optionalValue(z.coerce.number().int().min(1).max(65535)),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_SECURE: optionalBoolean,
    SMTP_TIMEOUT: optionalValue(z.coerce.number().int().min(1000).max(120000)),
    SMTP_FORCE_TLS: optionalBoolean,
    SMTP_FROM: z.string().optional(),
    MAIL_FROM: z.string().default("no-reply@loomline.local"),
    EMAIL_PROVIDER: optionalValue(z.enum(["smtp", "brevo", "webhook"])),
    EMAIL_API_KEY: optionalValue(z.string()),
    EMAIL_FROM: z.string().optional(),
    EMAIL_WEBHOOK_URL: optionalValue(z.url()),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
    STRIPE_SECRET_KEY: z.string().optional(),
    PAYPAL_CLIENT_ID: z.string().optional(),
    PAYPAL_CLIENT_SECRET: z.string().optional(),
    PAYPAL_WEBHOOK_ID: z.string().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    SETTINGS_ENCRYPTION_KEY: z.string().optional(),
    APP_URL: z.url().default("http://localhost:3000"),
    // Installation
    INSTALL_LOCK_FILE: z.string().default(".installed"),
    INSTALLATION_SETUP_TOKEN: optionalValue(z.string().min(32)),
  })
  .superRefine((value, context) => {
    if (
      value.NODE_ENV === "production" &&
      (value.JWT_SECRET === "loomline-development-secret-change-me" || value.JWT_SECRET.length < 32)
    ) {
      context.addIssue({
        code: "custom",
        path: ["JWT_SECRET"],
        message: "Production JWT_SECRET must be unique and at least 32 characters",
      });
    }
    if (value.NODE_ENV === "production" && !value.SETTINGS_ENCRYPTION_KEY) {
      context.addIssue({
        code: "custom",
        path: ["SETTINGS_ENCRYPTION_KEY"],
        message: "SETTINGS_ENCRYPTION_KEY is required in production",
      });
    }
    if (value.NODE_ENV === "production" && !value.INSTALLATION_SETUP_TOKEN) {
      context.addIssue({
        code: "custom",
        path: ["INSTALLATION_SETUP_TOKEN"],
        message: "INSTALLATION_SETUP_TOKEN is required in production",
      });
    }
    if (
      value.SETTINGS_ENCRYPTION_KEY &&
      Buffer.from(value.SETTINGS_ENCRYPTION_KEY, "base64url").length !== 32
    ) {
      context.addIssue({
        code: "custom",
        path: ["SETTINGS_ENCRYPTION_KEY"],
        message: "SETTINGS_ENCRYPTION_KEY must be a base64url-encoded 32-byte key",
      });
    }
    if (value.EMAIL_PROVIDER === "brevo" && !value.EMAIL_API_KEY) {
      context.addIssue({
        code: "custom",
        path: ["EMAIL_API_KEY"],
        message: "EMAIL_API_KEY is required when EMAIL_PROVIDER is brevo",
      });
    }
    if (
      value.NODE_ENV === "production" &&
      value.EMAIL_WEBHOOK_URL &&
      new URL(value.EMAIL_WEBHOOK_URL).protocol !== "https:"
    ) {
      context.addIssue({
        code: "custom",
        path: ["EMAIL_WEBHOOK_URL"],
        message: "EMAIL_WEBHOOK_URL must use HTTPS in production",
      });
    }
    if (Boolean(value.SMTP_USER) !== Boolean(value.SMTP_PASS || value.SMTP_PASSWORD)) {
      context.addIssue({
        code: "custom",
        path: ["SMTP_USER"],
        message: "SMTP_USER and SMTP_PASS must be configured together",
      });
    }
  });
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${details}\n\nCopy .env.example to .env.`);
}
export const env = {
  ...parsed.data,
  CORS_ORIGINS: [...new Set([...parsed.data.CORS_ORIGINS, new URL(parsed.data.APP_URL).origin])],
};
export const isProduction = env.NODE_ENV === "production";
