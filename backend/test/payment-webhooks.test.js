import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { verifyWebhookSignature } from "../src/services/payment.js";

test("Razorpay webhook signatures authenticate the exact request body", () => {
  const payload = JSON.stringify({ event: "payment.captured", id: "evt_test" });
  const secret = "test-webhook-secret";
  const signature = createHmac("sha256", secret).update(payload).digest("hex");

  assert.equal(verifyWebhookSignature("razorpay", payload, signature, secret), true);
  assert.equal(verifyWebhookSignature("razorpay", `${payload} `, signature, secret), false);
  assert.equal(verifyWebhookSignature("razorpay", payload, signature, "wrong-secret"), false);
  assert.equal(verifyWebhookSignature("razorpay", payload, "", secret), false);
});
