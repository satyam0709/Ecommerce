import assert from "node:assert/strict";
import test from "node:test";
import { sendBrevoEmail } from "../src/lib/mailer.js";

test("Brevo delivery uses HTTPS API credentials, sender, and text content", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 201 };
  };
  try {
    await sendBrevoEmail(
      { to: "customer@example.com", subject: "Order update", body: "Your order shipped." },
      { apiKey: "test-api-key", from: "Loom & Line <orders@example.com>" },
    );
    assert.equal(request.url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(request.options.headers["api-key"], "test-api-key");
    const body = JSON.parse(request.options.body);
    assert.deepEqual(body.sender, { email: "orders@example.com", name: "Loom & Line" });
    assert.deepEqual(body.to, [{ email: "customer@example.com" }]);
    assert.equal(body.textContent, "Your order shipped.");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Brevo delivery reports provider failures without exposing response content", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 401, text: async () => "sensitive body" });
  try {
    await assert.rejects(
      sendBrevoEmail(
        { to: "customer@example.com", subject: "Test", body: "Test" },
        { apiKey: "test-api-key", from: "orders@example.com" },
      ),
      (error) => {
        assert.equal(error.code, "BREVO_HTTP_401");
        assert.doesNotMatch(error.message, /sensitive body|test-api-key/);
        return true;
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
