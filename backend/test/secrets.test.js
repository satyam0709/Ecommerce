import assert from "node:assert/strict";
import test from "node:test";
import { decryptSecret, encryptSecret, isEncryptedSecret } from "../src/lib/secrets.js";

test("secrets are encrypted at rest and decrypt to their original value", () => {
  const secret = "provider-secret-value";
  const encrypted = encryptSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(isEncryptedSecret(encrypted), true);
  assert.equal(decryptSecret(encrypted), secret);
});

test("tampered encrypted secrets fail authentication", () => {
  const encrypted = encryptSecret("provider-secret-value");
  const [prefix, version, iv, authTag, ciphertext] = encrypted.split(":");
  const changedTag = `${authTag.startsWith("A") ? "B" : "A"}${authTag.slice(1)}`;
  assert.throws(() => decryptSecret(`${prefix}:${version}:${iv}:${changedTag}:${ciphertext}`));
});

test("legacy plaintext can be read for migration", () => {
  assert.equal(isEncryptedSecret("legacy-secret"), false);
  assert.equal(decryptSecret("legacy-secret"), "legacy-secret");
});
