/**
 * Phase 0 – Self-contained test environment.
 *
 * Sets every required env var so tests run from a clean checkout
 * without a .env file.  Must be imported *before* src/config/env.js.
 */

const TEST_ENV = {
  NODE_ENV: "test",
  HOST: "127.0.0.1",
  PORT: "4000",
  CORS_ORIGINS: "http://localhost:3000",
  TRUST_PROXY: "0",
  // MONGODB_URI is set at runtime by the MongoMemoryReplSet helper
  MONGODB_URI: "mongodb://127.0.0.1:27017/loomline-test",
  LOG_LEVEL: "silent",
  RATE_LIMIT_WINDOW_MS: "60000",
  RATE_LIMIT_MAX: "10000", // effectively no limit during tests
  SHUTDOWN_TIMEOUT_MS: "2000",
  JWT_SECRET: "test-jwt-secret-at-least-16-chars",
  JWT_ACCESS_TTL: "15m",
  JWT_REFRESH_TTL: "30d",
  OTP_TTL_MINUTES: "10",
  UPLOAD_DIR: "uploads",
  MAX_UPLOAD_MB: "5",
  APP_URL: "http://localhost:3000",
  INSTALL_LOCK_FILE: ".installed-test",
  INSTALLATION_SETUP_TOKEN: "test-installation-setup-token-minimum-32",
  GOOGLE_CLIENT_ID: "test-google-client-id",
  MAIL_FROM: "no-reply@test.local",
  EMAIL_PROVIDER: "brevo",
  EMAIL_API_KEY: "test-brevo-api-key",
  EMAIL_FROM: "Loom & Line <no-reply@test.local>",
  AUTH_REFRESH_COOKIE: "true",
};

for (const [key, value] of Object.entries(TEST_ENV)) {
  process.env[key] = value;
}
