// Re-export password utilities for tests (avoids circular env dependency)
export { hashPassword, verifyPassword, generateOtp } from "./lib/password.js";
