import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_SECONDS = 30;
const CODE_DIGITS = 6;

function encodeBase32(bytes) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(secret) {
  let bits = 0;
  let value = 0;
  const output = [];
  for (const character of String(secret).toUpperCase().replace(/=+$/u, "")) {
    const index = BASE32_ALPHABET.indexOf(character);
    if (index < 0) {
      throw new Error("TOTP secret contains invalid base32 data");
    }
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function codeForStep(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", decodeBase32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary =
    ((digest[offset] & 127) << 24) |
    ((digest[offset + 1] & 255) << 16) |
    ((digest[offset + 2] & 255) << 8) |
    (digest[offset + 3] & 255);
  return String(binary % 10 ** CODE_DIGITS).padStart(CODE_DIGITS, "0");
}

function constantTimeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function generateTotpSecret() {
  return encodeBase32(randomBytes(20));
}

export function generateTotpCode(secret, now = new Date()) {
  return codeForStep(secret, Math.floor(now.getTime() / 1000 / STEP_SECONDS));
}

export function matchingTotpStep(secret, code, now = new Date()) {
  if (!/^\d{6}$/u.test(String(code ?? ""))) {
    return null;
  }
  const currentStep = Math.floor(now.getTime() / 1000 / STEP_SECONDS);
  for (const step of [currentStep, currentStep - 1, currentStep + 1]) {
    if (step >= 0 && constantTimeEqual(codeForStep(secret, step), code)) {
      return step;
    }
  }
  return null;
}

export function recoveryCodeHash(code) {
  return createHash("sha256")
    .update(
      String(code ?? "")
        .replace(/[\s-]/gu, "")
        .toUpperCase(),
    )
    .digest("hex");
}

export function generateRecoveryCodes(count = 10) {
  return Array.from({ length: count }, () => randomBytes(10).toString("hex").toUpperCase());
}

export function normalizeRecoveryCode(code) {
  return String(code ?? "")
    .replace(/[\s-]/gu, "")
    .toUpperCase();
}

export const TOTP_STEP_SECONDS = STEP_SECONDS;
