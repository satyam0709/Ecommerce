import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../config/env.js";

const PREFIX = "enc:v1:";

function encryptionKey() {
  if (env.SETTINGS_ENCRYPTION_KEY) {
    return Buffer.from(env.SETTINGS_ENCRYPTION_KEY, "base64url");
  }
  return createHash("sha256").update(env.JWT_SECRET).digest();
}

export function encryptSecret(value) {
  const plaintext = String(value ?? "");
  if (!plaintext || plaintext.startsWith(PREFIX)) {
    return plaintext;
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return `${PREFIX}${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${ciphertext.toString("base64url")}`;
}

export function isEncryptedSecret(value) {
  return String(value ?? "").startsWith(PREFIX);
}

export function decryptSecret(value) {
  const encoded = String(value ?? "");
  if (!encoded.startsWith(PREFIX)) {
    return encoded;
  }
  const [iv, authTag, ciphertext] = encoded.slice(PREFIX.length).split(":");
  if (!iv || !authTag || !ciphertext) {
    throw new Error("Stored secret has an invalid encrypted format");
  }
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(authTag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
