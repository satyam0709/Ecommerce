import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";
import { AppError } from "../lib/AppError.js";
import { decryptSecret, encryptSecret, isEncryptedSecret } from "../lib/secrets.js";
import { Payment, PaymentGateway } from "../models/commerce.js";
export async function enabledGateways() {
  const stored = await PaymentGateway.find().sort({ displayOrder: 1 }).lean();
  for (const gateway of stored) {
    const updates = {};
    const secretFields = ["apiKey", "apiSecret", "webhookSecret", "webhookId"];
    for (const key of secretFields) {
      if (gateway[key] && !isEncryptedSecret(gateway[key])) {
        updates[key] = encryptSecret(gateway[key]);
      }
    }
    if (Object.keys(updates).length) {
      await PaymentGateway.updateOne({ _id: gateway._id }, { $set: updates });
      Object.assign(gateway, updates);
    }
    for (const key of secretFields) {
      gateway[key] = decryptSecret(gateway[key]);
    }
  }
  const defaults = ["razorpay", "stripe", "paypal", "cod", "bank-transfer"];
  const result = defaults.map((provider) => {
    const found = stored.find((item) => item.provider === provider);
    return (
      found ?? {
        provider,
        enabled: provider === "cod",
        mode: "test",
        displayName: provider,
        apiKey: "",
        apiSecret: "",
        webhookSecret: "",
      }
    );
  });
  return result;
}
export async function assertGatewayEnabled(provider) {
  const gateways = await enabledGateways();
  const gateway = gateways.find((item) => item.provider === provider);
  if (!gateway?.enabled) {
    throw AppError.badRequest(`${provider} payments are not enabled`);
  }
}
async function basicAuth(user, password) {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
}
export async function createProviderPayment(input) {
  const gateway = (await enabledGateways()).find((item) => item.provider === input.provider);
  const mode = gateway?.mode ?? "test";
  const amountPaise = Math.round(input.amount * 100);
  if (input.provider === "razorpay") {
    const key = env.RAZORPAY_KEY_ID || gateway?.apiKey;
    const secret = env.RAZORPAY_KEY_SECRET || gateway?.apiSecret;
    if (key && secret) {
      const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: await basicAuth(key, secret),
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: input.currency,
          receipt: input.orderNumber,
          notes: { email: input.customerEmail },
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        throw AppError.badRequest(`Razorpay order creation failed (${response.status})`);
      }
      const raw = await response.json();
      return {
        providerOrderId: String(raw.id ?? ""),
        publicKey: key,
        mode,
        raw: { id: raw.id, amount: raw.amount, currency: raw.currency },
      };
    }
    if (env.NODE_ENV === "production" || mode === "live") {
      throw AppError.badRequest("Razorpay credentials are required for live payments");
    }
    return {
      providerOrderId: `demo_rzp_${Date.now()}`,
      mode: "demo",
      raw: { amount: amountPaise },
    };
  }
  if (input.provider === "stripe") {
    const secret = gateway?.apiSecret || env.STRIPE_SECRET_KEY;
    if (secret) {
      const body = new URLSearchParams({
        "line_items[0][price_data][currency]": input.currency.toLowerCase(),
        "line_items[0][price_data][product_data][name]": `Order ${input.orderNumber}`,
        "line_items[0][price_data][unit_amount]": String(amountPaise),
        "line_items[0][quantity]": "1",
        mode: "payment",
        success_url: `${env.APP_URL}/checkout/success?provider=stripe&orderNumber=${encodeURIComponent(input.orderNumber)}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${env.APP_URL}/checkout?canceled=true`,
        customer_email: input.customerEmail,
        client_reference_id: input.orderNumber,
        "metadata[orderNumber]": input.orderNumber,
      });
      const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          authorization: `Bearer ${secret}`,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        throw AppError.badRequest(`Stripe session creation failed (${response.status})`);
      }
      const raw = await response.json();
      return {
        providerOrderId: String(raw.id ?? ""),
        checkoutUrl: typeof raw.url === "string" ? raw.url : undefined,
        mode,
        raw: { id: raw.id, payment_status: raw.payment_status },
      };
    }
    if (env.NODE_ENV === "production" || mode === "live") {
      throw AppError.badRequest("Stripe credentials are required for live payments");
    }
    return { providerOrderId: `demo_cs_${Date.now()}`, mode: "demo", raw: {} };
  }
  if (input.provider === "paypal") {
    const clientId = gateway?.apiKey || env.PAYPAL_CLIENT_ID;
    const clientSecret = gateway?.apiSecret || env.PAYPAL_CLIENT_SECRET;
    if (clientId && clientSecret) {
      const baseUrl =
        mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
      const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
        method: "POST",
        headers: {
          authorization: await basicAuth(clientId, clientSecret),
          "content-type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
        signal: AbortSignal.timeout(10_000),
      });
      if (!tokenResponse.ok) {
        throw AppError.badRequest(`PayPal token request failed (${tokenResponse.status})`);
      }
      const token = await tokenResponse.json();
      const orderResponse = await fetch(`${baseUrl}/v2/checkout/orders`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token.access_token ?? ""}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              custom_id: input.orderNumber,
              amount: { currency_code: input.currency, value: input.amount.toFixed(2) },
            },
          ],
          application_context: {
            return_url: `${env.APP_URL}/checkout/success?provider=paypal&orderNumber=${encodeURIComponent(input.orderNumber)}`,
            cancel_url: `${env.APP_URL}/checkout?canceled=true`,
          },
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!orderResponse.ok) {
        throw AppError.badRequest(`PayPal order creation failed (${orderResponse.status})`);
      }
      const raw = await orderResponse.json();
      return {
        providerOrderId: String(raw.id ?? ""),
        checkoutUrl: raw.links?.find((link) => link.rel === "approve")?.href,
        mode,
        raw: { id: raw.id, status: raw.status },
      };
    }
    if (env.NODE_ENV === "production" || mode === "live") {
      throw AppError.badRequest("PayPal credentials are required for live payments");
    }
    return { providerOrderId: `demo_pp_${Date.now()}`, mode: "demo", raw: {} };
  }
  return { providerOrderId: `offline_${Date.now()}`, mode: "demo", raw: {} };
}
export async function verifyProviderPayment({
  provider,
  payment,
  order,
  providerPaymentId = "",
  signature = "",
}) {
  const gateway = (await enabledGateways()).find((item) => item.provider === provider);
  if (provider === "razorpay") {
    const key = env.RAZORPAY_KEY_ID || gateway?.apiKey;
    const secret = env.RAZORPAY_KEY_SECRET || gateway?.apiSecret;
    if (!key || !secret || !providerPaymentId || !signature) {
      throw AppError.badRequest("Razorpay payment credentials are incomplete");
    }
    const expected = createHmac("sha256", secret)
      .update(`${payment.providerOrderId}|${providerPaymentId}`)
      .digest("hex");
    if (!safeEqual(expected, signature)) {
      throw AppError.badRequest("Payment signature verification failed");
    }
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(providerPaymentId)}`,
      {
        headers: { authorization: await basicAuth(key, secret) },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      throw new AppError("Razorpay payment verification is unavailable", 503, {
        code: "PAYMENT_PROVIDER_UNAVAILABLE",
      });
    }
    const result = await response.json();
    if (
      result.order_id !== payment.providerOrderId ||
      result.status !== "captured" ||
      Number(result.amount) !== Math.round(Number(order.total) * 100) ||
      String(result.currency).toUpperCase() !== String(order.currency ?? "INR").toUpperCase()
    ) {
      throw AppError.badRequest("Razorpay payment does not match this order");
    }
    return {
      providerPaymentId,
      raw: {
        id: result.id,
        status: result.status,
        amount: result.amount,
        currency: result.currency,
      },
    };
  }

  if (provider === "stripe") {
    const secret = gateway?.apiSecret || env.STRIPE_SECRET_KEY;
    if (!secret || !payment.providerOrderId) {
      throw AppError.badRequest("Stripe payment credentials are incomplete");
    }
    const response = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(payment.providerOrderId)}`,
      {
        headers: { authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      throw new AppError("Stripe payment verification is unavailable", 503, {
        code: "PAYMENT_PROVIDER_UNAVAILABLE",
      });
    }
    const result = await response.json();
    if (
      result.payment_status !== "paid" ||
      result.client_reference_id !== order.orderNumber ||
      Number(result.amount_total) !== Math.round(Number(order.total) * 100) ||
      String(result.currency).toUpperCase() !== String(order.currency ?? "INR").toUpperCase()
    ) {
      throw AppError.badRequest("Stripe payment does not match this order");
    }
    return {
      providerPaymentId: String(result.payment_intent ?? ""),
      raw: { id: result.id, payment_status: result.payment_status },
    };
  }

  if (provider === "paypal") {
    const clientId = gateway?.apiKey || env.PAYPAL_CLIENT_ID;
    const clientSecret = gateway?.apiSecret || env.PAYPAL_CLIENT_SECRET;
    if (!clientId || !clientSecret || !payment.providerOrderId) {
      throw AppError.badRequest("PayPal payment credentials are incomplete");
    }
    const baseUrl =
      gateway?.mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        authorization: await basicAuth(clientId, clientSecret),
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenResponse.ok) {
      throw new AppError("PayPal payment verification is unavailable", 503, {
        code: "PAYMENT_PROVIDER_UNAVAILABLE",
      });
    }
    const token = await tokenResponse.json();
    const authorization = { authorization: `Bearer ${token.access_token ?? ""}` };
    const orderUrl = `${baseUrl}/v2/checkout/orders/${encodeURIComponent(payment.providerOrderId)}`;
    let response = await fetch(orderUrl, {
      headers: authorization,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new AppError("PayPal payment verification is unavailable", 503, {
        code: "PAYMENT_PROVIDER_UNAVAILABLE",
      });
    }
    let result = await response.json();
    if (result.status === "APPROVED") {
      response = await fetch(`${orderUrl}/capture`, {
        method: "POST",
        headers: { ...authorization, "content-type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        throw new AppError("PayPal could not capture this payment", 503, {
          code: "PAYMENT_PROVIDER_UNAVAILABLE",
        });
      }
      result = await response.json();
    }
    const purchase = result.purchase_units?.[0];
    const capture = purchase?.payments?.captures?.[0];
    if (
      result.status !== "COMPLETED" ||
      purchase?.custom_id !== order.orderNumber ||
      capture?.status !== "COMPLETED" ||
      Math.abs(Number(capture.amount?.value) - Number(order.total)) > 0.01 ||
      String(capture.amount?.currency_code).toUpperCase() !==
        String(order.currency ?? "INR").toUpperCase()
    ) {
      throw AppError.badRequest("PayPal payment does not match this order");
    }
    return {
      providerPaymentId: String(capture.id ?? ""),
      raw: { id: result.id, status: result.status },
    };
  }

  throw AppError.badRequest("Unsupported payment provider");
}
export async function issueProviderRefund(payment, amount, reason, options = {}) {
  const provider = payment.provider;
  const gateway = (await enabledGateways()).find((item) => item.provider === provider);
  if (provider === "cod" || provider === "bank-transfer") {
    return { status: "pending", reference: "manual-review" };
  }
  if (payment.mode === "demo") {
    throw AppError.badRequest("Demo payments cannot be refunded through a payment provider");
  }
  if (provider === "razorpay") {
    const key = env.RAZORPAY_KEY_ID || gateway?.apiKey;
    const secret = env.RAZORPAY_KEY_SECRET || gateway?.apiSecret;
    if (!key || !secret || !payment.providerPaymentId) {
      throw AppError.badRequest("Razorpay refund credentials are incomplete");
    }
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(payment.providerPaymentId)}/refund`,
      {
        method: "POST",
        headers: {
          authorization: await basicAuth(key, secret),
          "content-type": "application/json",
        },
        body: JSON.stringify({ amount: Math.round(amount * 100), notes: { reason } }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      throw new AppError("Razorpay could not process the refund", 502, {
        code: "REFUND_PROVIDER_FAILED",
      });
    }
    const result = await response.json();
    return {
      status: result.status === "processed" ? "processed" : "pending",
      reference: String(result.id ?? ""),
    };
  }
  if (provider === "stripe") {
    const secret = gateway?.apiSecret || env.STRIPE_SECRET_KEY;
    if (!secret || !payment.providerPaymentId) {
      throw AppError.badRequest("Stripe refund credentials are incomplete");
    }
    const body = new URLSearchParams({
      payment_intent: payment.providerPaymentId,
      amount: String(Math.round(amount * 100)),
      "metadata[reason]": reason,
    });
    const response = await fetch("https://api.stripe.com/v1/refunds", {
      method: "POST",
      headers: {
        authorization: `Bearer ${secret}`,
        "content-type": "application/x-www-form-urlencoded",
        ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new AppError("Stripe could not process the refund", 502, {
        code: "REFUND_PROVIDER_FAILED",
      });
    }
    const result = await response.json();
    return {
      status:
        result.status === "succeeded"
          ? "processed"
          : result.status === "failed"
            ? "failed"
            : "pending",
      reference: String(result.id ?? ""),
    };
  }
  if (provider === "paypal") {
    const clientId = gateway?.apiKey || env.PAYPAL_CLIENT_ID;
    const clientSecret = gateway?.apiSecret || env.PAYPAL_CLIENT_SECRET;
    if (!clientId || !clientSecret || !payment.providerPaymentId) {
      throw AppError.badRequest("PayPal refund credentials are incomplete");
    }
    const baseUrl =
      gateway?.mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        authorization: await basicAuth(clientId, clientSecret),
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenResponse.ok) {
      throw new AppError("PayPal refund credentials could not be verified", 502, {
        code: "REFUND_PROVIDER_FAILED",
      });
    }
    const token = await tokenResponse.json();
    const response = await fetch(
      `${baseUrl}/v2/payments/captures/${encodeURIComponent(payment.providerPaymentId)}/refund`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token.access_token ?? ""}`,
          "content-type": "application/json",
          ...(options.idempotencyKey ? { "PayPal-Request-Id": options.idempotencyKey } : {}),
        },
        body: JSON.stringify({
          amount: { value: amount.toFixed(2), currency_code: payment.currency ?? "INR" },
          note_to_payer: reason,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      throw new AppError("PayPal could not process the refund", 502, {
        code: "REFUND_PROVIDER_FAILED",
      });
    }
    const result = await response.json();
    return {
      status: result.status === "COMPLETED" ? "processed" : "pending",
      reference: String(result.id ?? ""),
    };
  }
  throw AppError.badRequest("This payment method requires a manual refund");
}
export function verifyWebhookSignature(provider, payload, signature, secret) {
  if (!signature || !secret) {
    return false;
  }
  if (provider === "razorpay") {
    const expected = createHmac("sha256", secret).update(payload).digest("hex");
    return safeEqual(expected, signature);
  }
  if (provider === "stripe") {
    const timestamp =
      signature
        .split(",")
        .find((part) => part.startsWith("t="))
        ?.slice(2) ?? "";
    const candidate =
      signature
        .split(",")
        .find((part) => part.startsWith("v1="))
        ?.slice(3) ?? "";
    if (!timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) {
      return false;
    }
    const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
    return safeEqual(expected, candidate);
  }
  if (provider === "paypal") {
    return false;
  }
  return false;
}
export async function verifyPaypalWebhook(payload, headers, gateway) {
  const clientId = gateway?.apiKey || env.PAYPAL_CLIENT_ID;
  const clientSecret = gateway?.apiSecret || env.PAYPAL_CLIENT_SECRET;
  const webhookId = gateway?.webhookId || env.PAYPAL_WEBHOOK_ID;
  if (!clientId || !clientSecret || !webhookId) {
    return false;
  }
  const baseUrl =
    gateway?.mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  let tokenResponse;
  try {
    tokenResponse = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        authorization: await basicAuth(clientId, clientSecret),
        "content-type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new AppError("PayPal verification is temporarily unavailable", 503, {
      code: "PAYMENT_PROVIDER_UNAVAILABLE",
      cause: error,
    });
  }
  if (!tokenResponse.ok) {
    throw new AppError("PayPal credentials could not be verified", 503, {
      code: "PAYMENT_PROVIDER_UNAVAILABLE",
    });
  }
  const token = await tokenResponse.json();
  let verification;
  try {
    verification = await fetch(`${baseUrl}/v1/notifications/verify-webhook-signature`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token.access_token ?? ""}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        auth_algo: headers.authAlgo,
        cert_url: headers.certUrl,
        transmission_id: headers.transmissionId,
        transmission_sig: headers.transmissionSig,
        transmission_time: headers.transmissionTime,
        webhook_id: webhookId,
        webhook_event: payload,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new AppError("PayPal verification is temporarily unavailable", 503, {
      code: "PAYMENT_PROVIDER_UNAVAILABLE",
      cause: error,
    });
  }
  if (!verification.ok) {
    throw new AppError("PayPal signature verification is unavailable", 503, {
      code: "PAYMENT_PROVIDER_UNAVAILABLE",
    });
  }
  const result = await verification.json();
  return result.verification_status === "SUCCESS";
}
function safeEqual(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function markPayment(input) {
  const existing = await Payment.findOne({ orderId: input.orderId, provider: input.provider }).sort(
    { createdAt: -1 },
  );
  if (existing) {
    existing.status = input.status;
    existing.providerPaymentId = input.providerPaymentId ?? existing.providerPaymentId;
    existing.raw = { ...existing.raw, ...(input.raw ?? {}) };
    existing.failureReason = input.failureReason ?? "";
    await existing.save();
    return existing;
  }
  return Payment.create({
    orderId: input.orderId,
    provider: input.provider,
    providerPaymentId: input.providerPaymentId ?? "",
    providerOrderId: input.providerOrderId ?? "",
    amount: input.amount,
    status: input.status,
    mode: input.mode,
    raw: input.raw ?? {},
    failureReason: input.failureReason ?? "",
  });
}
export async function paymentHistory(filter = {}) {
  return Payment.find(filter)
    .populate("orderId", "orderNumber customer")
    .sort({ createdAt: -1 })
    .lean();
}
