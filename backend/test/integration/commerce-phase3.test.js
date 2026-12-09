import "../setup/env.js";

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { after, before, describe, it } from "node:test";
import {
  Cart,
  Coupon,
  Order,
  Payment,
  PaymentGateway,
  PaymentWebhookEvent,
  Shipment,
  ShippingMethod,
} from "../../src/models/commerce.js";
import { Product } from "../../src/models/catalog.js";
import { Setting, TaxRate } from "../../src/models/system.js";
import { buildInvoiceSnapshot } from "../../src/services/invoices.js";
import { renderInvoiceHtml } from "../../src/services/invoice-template.js";
import { expireOnlineReservations } from "../../src/services/payment-state.js";
import { api, authHeader, seedTestUsers } from "../setup/harness.js";
import { startDatabase, stopDatabase } from "../setup/db.js";

let originalFetch;
let sequence = 0;
let users;

const address = (email) => ({
  fullName: "Phase Three Buyer",
  email,
  phone: "9876543210",
  line1: "10 Test Street",
  line2: "",
  city: "Mumbai",
  state: "Maharashtra",
  postalCode: "400001",
  country: "India",
});

async function createProduct(stock = 5) {
  sequence += 1;
  return Product.create({
    name: `Phase Three Product ${sequence}`,
    slug: `phase-three-product-${Date.now()}-${sequence}`,
    sku: `P3-${sequence}`,
    regularPrice: 100,
    stock,
    isActive: true,
  });
}

async function addToCart(product, buyer = users.customerA, quantity = 1, couponCode = "") {
  await Cart.findOneAndUpdate(
    { userId: buyer.user._id },
    {
      $set: {
        userId: buyer.user._id,
        sessionId: "",
        items: [{ productId: product._id, quantity }],
        couponCode,
      },
    },
    { upsert: true, returnDocument: "after" },
  );
}

async function checkout(buyer = users.customerA, paymentMethod = "cod", extra = {}) {
  return api
    .post("/api/v1/orders/checkout")
    .set("Authorization", authHeader(buyer.token))
    .send({
      shippingAddress: address(buyer.user.email),
      paymentMethod,
      ...extra,
    });
}

async function createAccountOrder(user, product, overrides = {}) {
  sequence += 1;
  const order = await Order.create({
    orderNumber: `P3-${Date.now()}-${sequence}`,
    userId: user._id,
    customer: { name: user.name, email: user.email, phone: "9876543210" },
    shippingAddress: address(user.email),
    billingAddress: address(user.email),
    items: [
      {
        productId: product._id,
        name: product.name,
        sku: product.sku,
        price: 100,
        quantity: 1,
        total: 100,
      },
    ],
    subtotal: 100,
    total: 100,
    paymentMethod: "cod",
    ...overrides,
  });
  return order;
}

before(async () => {
  await startDatabase();
  users = await seedTestUsers();
  originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input).startsWith("https://api.brevo.com/v3/smtp/email")) {
      return { ok: true, status: 201 };
    }
    if (String(input).includes("/refund")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: "processed", id: `rfnd-phase3-${sequence}` }),
      };
    }
    return originalFetch(input, init);
  };
});

after(async () => {
  globalThis.fetch = originalFetch;
  await stopDatabase();
});

describe("Phase 3 checkout, inventory, and payment", () => {
  it("rejects unauthenticated checkout and disables guest order lookup", async () => {
    const product = await createProduct();
    const sessionId = `guest-${Date.now()}-${sequence}`;
    await Cart.create({
      userId: null,
      sessionId,
      items: [{ productId: product._id, quantity: 1 }],
    });

    const anonymousCheckout = await api
      .post("/api/v1/orders/checkout")
      .set("X-Session-Id", sessionId)
      .send({
        shippingAddress: address(`guest-${sequence}@test.local`),
        paymentMethod: "cod",
      });
    assert.equal(anonymousCheckout.status, 401);

    await addToCart(product, users.customerA);
    const placed = await checkout(users.customerA);
    assert.equal(placed.status, 201);
    assert.equal(placed.body.data.lookupToken, undefined);

    const path = `/api/v1/orders/guest/${placed.body.data.order.orderNumber}`;
    const anonymousLookup = await api.get(path);
    assert.equal(anonymousLookup.status, 401);

    const authedGuestLookup = await api
      .get(path)
      .set("Authorization", authHeader(users.customerA.token));
    assert.equal(authedGuestLookup.status, 403);

    const retrieved = await api
      .get(`/api/v1/orders/${placed.body.data.order._id}`)
      .set("Authorization", authHeader(users.customerA.token));
    assert.equal(retrieved.status, 200);
    assert.equal(retrieved.body.data.orderNumber, placed.body.data.order.orderNumber);
  });

  it("reserves online stock and releases it after a verified failed-payment webhook", async () => {
    const product = await createProduct(2);
    const secret = `phase3-webhook-${sequence}`;
    await PaymentGateway.findOneAndUpdate(
      { provider: "razorpay" },
      { $set: { enabled: true, mode: "test", webhookSecret: secret } },
      { upsert: true, returnDocument: "after" },
    );
    await addToCart(product, users.customerA);

    const placed = await checkout(users.customerA, "razorpay");
    assert.equal(placed.status, 201);
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 1);
    const order = await Order.findOne({ orderNumber: placed.body.data.order.orderNumber });
    assert.equal(order.stockReserved, true);
    assert.ok(order.stockReservationExpiresAt > new Date());

    const payload = {
      id: `evt-phase3-failed-${sequence}`,
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: `pay-phase3-failed-${sequence}`,
            order_id: placed.body.data.payment.providerOrderId,
            amount: Math.round(order.total * 100),
            currency: "INR",
          },
        },
      },
    };
    const raw = JSON.stringify(payload);
    const signature = createHmac("sha256", secret).update(raw).digest("hex");
    const failed = await api
      .post("/api/v1/payments/webhook/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", signature)
      .send(raw);

    assert.equal(failed.status, 200);
    const duplicate = await api
      .post("/api/v1/payments/webhook/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", signature)
      .send(raw);
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.duplicate, true);
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 2);
    const refreshedOrder = await Order.findById(order._id);
    assert.equal(refreshedOrder.stockReserved, false);
    assert.equal(refreshedOrder.paymentStatus, "failed");
    assert.equal(await Payment.countDocuments({ orderId: order._id }), 1);
  });

  it("verifies online payments only for the authenticated order owner", async () => {
    const product = await createProduct(2);
    await addToCart(product, users.customerA);
    const placed = await checkout(users.customerA, "razorpay");
    assert.equal(placed.status, 201);

    const payload = {
      orderId: placed.body.data.order._id,
      provider: "razorpay",
      providerPaymentId: "demo",
      demo: true,
    };
    const unauthenticated = await api.post("/api/v1/payments/verify").send(payload);
    assert.equal(unauthenticated.status, 401);

    const otherUser = await api
      .post("/api/v1/payments/verify")
      .set("Authorization", authHeader(users.customerB.token))
      .send(payload);
    assert.equal(otherUser.status, 404);

    const verified = await api
      .post("/api/v1/payments/verify")
      .set("Authorization", authHeader(users.customerA.token))
      .send(payload);
    assert.equal(verified.status, 200);
    assert.equal(verified.body.data.paymentStatus, "paid");
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 1);
  });

  it("expires online reservations transactionally and releases coupon usage", async () => {
    const product = await createProduct(2);
    const coupon = await Coupon.create({
      code: `EXPIRE${sequence}`,
      type: "fixed",
      value: 10,
      usageLimit: 2,
      isActive: true,
    });
    await addToCart(product, users.customerA, 1, coupon.code);
    const placed = await checkout(users.customerA, "razorpay");
    assert.equal(placed.status, 201);
    const order = await Order.findOne({ orderNumber: placed.body.data.order.orderNumber });
    order.stockReservationExpiresAt = new Date(Date.now() - 1_000);
    await order.save();

    assert.equal(await expireOnlineReservations(), 1);
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 2);
    assert.equal(await Coupon.findById(coupon._id).then((value) => value.usedCount), 0);
    assert.equal(await Order.findById(order._id).then((value) => value.paymentStatus), "failed");
    assert.equal(
      await Payment.findOne({ orderId: order._id }).then((value) => value.status),
      "failed",
    );
  });

  it("refunds a verified late capture after an online reservation expires", async () => {
    const product = await createProduct(2);
    const secret = `phase3-late-${sequence}`;
    await PaymentGateway.findOneAndUpdate(
      { provider: "razorpay" },
      { $set: { enabled: true, mode: "test", webhookSecret: secret } },
      { upsert: true, returnDocument: "after" },
    );
    await addToCart(product, users.customerA);
    const placed = await checkout(users.customerA, "razorpay");
    assert.equal(placed.status, 201);
    const order = await Order.findOne({ orderNumber: placed.body.data.order.orderNumber });
    order.stockReservationExpiresAt = new Date(Date.now() - 1_000);
    await order.save();
    const payload = {
      id: `evt-phase3-late-${sequence}`,
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: `pay-phase3-late-${sequence}`,
            order_id: placed.body.data.payment.providerOrderId,
            amount: Math.round(order.total * 100),
            currency: "INR",
          },
        },
      },
    };
    const raw = JSON.stringify(payload);
    const signature = createHmac("sha256", secret).update(raw).digest("hex");
    const captured = await api
      .post("/api/v1/payments/webhook/razorpay")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", signature)
      .send(raw);

    assert.equal(captured.status, 200);
    assert.equal(captured.body.lateCapture, true);
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 2);
    assert.equal(await Order.findById(order._id).then((value) => value.status), "Refunded");
    assert.equal(
      await Payment.findOne({ orderId: order._id }).then((value) => value.status),
      "refunded",
    );
    assert.equal(await PaymentWebhookEvent.countDocuments({ eventId: payload.id }), 1);
  });

  it("reconciles signed, replay-safe Razorpay refund webhooks", async () => {
    const secret = `phase3-refund-${sequence}`;
    await PaymentGateway.findOneAndUpdate(
      { provider: "razorpay" },
      { $set: { enabled: true, mode: "test", webhookSecret: secret } },
      { upsert: true, returnDocument: "after" },
    );
    const order = await createAccountOrder(users.customerA.user, await createProduct(), {
      paymentMethod: "razorpay",
      paymentStatus: "paid",
      status: "Order Confirmed",
    });
    await Payment.create({
      orderId: order._id,
      provider: "razorpay",
      providerPaymentId: `pay-refund-${sequence}`,
      amount: order.total,
      status: "captured",
      mode: "test",
      refunds: [
        {
          amount: order.total,
          reason: "Customer cancellation",
          status: "pending",
          reference: `rfnd-${sequence}`,
          idempotencyKey: `cancel-${order._id}-1`,
        },
      ],
    });
    const payload = {
      id: `evt-phase3-refund-${sequence}`,
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: `rfnd-${sequence}`,
            payment_id: `pay-refund-${sequence}`,
            amount: Math.round(order.total * 100),
            currency: "INR",
            status: "processed",
          },
        },
      },
    };
    const raw = JSON.stringify(payload);
    const signature = createHmac("sha256", secret).update(raw).digest("hex");
    const sendWebhook = () =>
      api
        .post("/api/v1/payments/webhook/razorpay")
        .set("Content-Type", "application/json")
        .set("x-razorpay-signature", signature)
        .send(raw);

    const processed = await sendWebhook();
    assert.equal(processed.status, 200);
    assert.equal(await Order.findById(order._id).then((value) => value.status), "Refunded");
    assert.equal(
      await Payment.findOne({ orderId: order._id }).then((value) => value.status),
      "refunded",
    );
    const duplicate = await sendWebhook();
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.duplicate, true);
    assert.equal(await PaymentWebhookEvent.countDocuments({ eventId: payload.id }), 1);
  });

  it("allows only one buyer to claim the last COD item without leaving a failed order", async () => {
    const product = await createProduct(1);
    await Promise.all([addToCart(product, users.customerA), addToCart(product, users.customerB)]);

    const results = await Promise.all([checkout(users.customerA), checkout(users.customerB)]);

    assert.equal(results.filter((result) => result.status === 201).length, 1);
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 0);
    const orders = await Order.find({ "items.productId": product._id }).select("_id").lean();
    assert.equal(orders.length, 1);
    assert.equal(await Payment.countDocuments({ orderId: orders[0]._id }), 1);
  });

  it("enforces coupon usage limits atomically across concurrent checkouts", async () => {
    const product = await createProduct(3);
    const coupon = await Coupon.create({
      code: `ONCE${sequence}`,
      type: "fixed",
      value: 10,
      usageLimit: 1,
      isActive: true,
    });
    await Promise.all([
      addToCart(product, users.customerA, 1, coupon.code),
      addToCart(product, users.customerB, 1, coupon.code),
    ]);

    const results = await Promise.all([checkout(users.customerA), checkout(users.customerB)]);

    assert.equal(results.filter((result) => result.status === 201).length, 1);
    assert.equal(await Coupon.findById(coupon._id).then((value) => value.usedCount), 1);
    assert.equal(await Order.countDocuments({ couponId: coupon._id }), 1);
  });

  it("recomputes discounted GST totals from database prices at checkout", async () => {
    const product = await createProduct(2);
    const coupon = await Coupon.create({
      code: `GST${sequence}`,
      type: "fixed",
      value: 10,
      isActive: true,
    });
    await TaxRate.create({
      name: "GST 18",
      rate: 18,
      gstType: "CGST_SGST",
      isActive: true,
    });
    await Setting.findOneAndUpdate(
      { key: "tax" },
      { $set: { value: { state: "Maharashtra" } } },
      { upsert: true, returnDocument: "after" },
    );
    await addToCart(product, users.customerA);

    const placed = await checkout(users.customerA, "cod", {
      code: coupon.code,
      total: 0,
      tax: 0,
    });

    assert.equal(placed.status, 201);
    const order = await Order.findOne({ orderNumber: placed.body.data.order.orderNumber });
    assert.equal(order.subtotal, 100);
    assert.equal(order.discount, 10);
    assert.equal(order.taxBreakdown.cgst, 8.1);
    assert.equal(order.taxBreakdown.sgst, 8.1);
    assert.equal(order.taxBreakdown.igst, 0);
    assert.equal(order.total, 155.2);
    assert.equal(order.items[0].discount, 10);
    assert.equal(order.items[0].tax, 16.2);
  });

  it("requires a configured, serviceable shipping method at checkout", async () => {
    const product = await createProduct(3);
    const method = await ShippingMethod.create({
      name: `Maharashtra ${sequence}`,
      price: 125,
      pincodes: ["400001"],
      locations: ["Maharashtra"],
      isActive: true,
    });
    await addToCart(product, users.customerA);

    const missingMethod = await checkout(users.customerA);
    assert.equal(missingMethod.status, 400);

    const wrongPincode = await checkout(users.customerA, "cod", {
      shippingMethodId: method._id,
      shippingAddress: {
        ...address(users.customerA.user.email),
        postalCode: "999999",
        state: "Gujarat",
      },
    });
    assert.equal(wrongPincode.status, 400);

    const listedByState = await api.get(
      "/api/v1/shipping/methods?pincode=999999&state=Maharashtra",
    );
    assert.equal(listedByState.status, 200);
    assert.equal(
      listedByState.body.data.some((item) => item._id === String(method._id)),
      true,
    );

    const placed = await checkout(users.customerA, "cod", {
      shippingMethodId: method._id,
    });
    assert.equal(placed.status, 201);
    const order = await Order.findOne({ orderNumber: placed.body.data.order.orderNumber });
    assert.equal(order.shippingCharges, 125);
    assert.equal(String(order.shippingMethodId), String(method._id));
  });

  it("rejects illegal order status jumps", async () => {
    const order = await createAccountOrder(users.customerA.user, await createProduct());
    const result = await api
      .patch(`/api/v1/orders/${order._id}/status`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ status: "Processing" });

    assert.equal(result.status, 409);
    assert.equal(await Order.findById(order._id).then((value) => value.status), "Order Placed");
  });

  it("enforces lifecycle transitions through shipment creation and updates", async () => {
    const order = await createAccountOrder(users.customerA.user, await createProduct());
    const createShipment = (status) =>
      api
        .post("/api/v1/shipping/shipments")
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ orderId: order._id, status });

    const skippedTransition = await createShipment("shipped");
    assert.equal(skippedTransition.status, 409);
    assert.equal(await Shipment.countDocuments({ orderId: order._id }), 0);

    order.status = "Packed";
    await order.save();
    const created = await createShipment("shipped");
    assert.equal(created.status, 201);
    assert.equal(await Order.findById(order._id).then((value) => value.status), "Shipped");

    const skippedDelivery = await api
      .patch(`/api/v1/shipping/shipments/${created.body.data._id}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ status: "delivered" });
    assert.equal(skippedDelivery.status, 409);

    const outForDelivery = await api
      .patch(`/api/v1/shipping/shipments/${created.body.data._id}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ status: "out-for-delivery" });
    assert.equal(outForDelivery.status, 200);
    assert.equal(await Order.findById(order._id).then((value) => value.status), "Out for Delivery");

    const delivered = await api
      .patch(`/api/v1/shipping/shipments/${created.body.data._id}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ status: "delivered" });
    assert.equal(delivered.status, 200);
    const deliveredOrder = await Order.findById(order._id);
    assert.equal(deliveredOrder.status, "Delivered");
    assert.ok(deliveredOrder.deliveredAt);
  });

  it("includes HSN codes and item tax on invoices", async () => {
    const order = await createAccountOrder(users.customerA.user, await createProduct(), {
      items: [
        {
          productId: (await createProduct())._id,
          name: "Taxable item",
          sku: "HSN-TEST",
          hsnCode: "610910",
          price: 100,
          quantity: 1,
          tax: 18,
          total: 118,
        },
      ],
    });
    const invoice = buildInvoiceSnapshot(order, {
      invoiceNumber: "LL-INV-2026-000001",
      issuedAt: new Date("2026-12-09T00:00:00.000Z"),
      site: { name: "Loom & Line" },
    });
    const html = await renderInvoiceHtml(invoice);
    assert.match(html, /HSN 610910/u);
    assert.match(html, /₹18\.00/u);
  });

  it("cancels transactionally, restores inventory, and records an idempotent demo refund", async () => {
    const product = await createProduct(4);
    product.stock = 3;
    product.soldCount = 1;
    await product.save();
    const order = await createAccountOrder(users.customerA.user, product, {
      paymentMethod: "razorpay",
      paymentStatus: "paid",
      stockDeducted: true,
      soldCountApplied: true,
    });
    await Payment.create({
      orderId: order._id,
      provider: "razorpay",
      amount: order.total,
      status: "captured",
      mode: "demo",
      providerPaymentId: "demo-payment",
    });

    const result = await api
      .post(`/api/v1/orders/${order._id}/cancel`)
      .set("Authorization", authHeader(users.customerA.token))
      .send({ reason: "Changed my mind" });

    assert.equal(result.status, 200);
    const updatedOrder = await Order.findById(order._id);
    const payment = await Payment.findOne({ orderId: order._id });
    const updatedProduct = await Product.findById(product._id);
    assert.equal(updatedOrder.status, "Refunded");
    assert.equal(updatedOrder.paymentStatus, "refunded");
    assert.equal(updatedProduct.stock, 4);
    assert.equal(updatedProduct.soldCount, 0);
    assert.equal(payment.refunds.length, 1);
    assert.equal(payment.refunds[0].status, "processed");
    assert.equal(payment.refunds[0].idempotencyKey, `cancel-${order._id}-1`);
  });

  it("makes admin refunds idempotent and reserves pending refunds against the cap", async () => {
    const order = await createAccountOrder(users.customerA.user, await createProduct(), {
      status: "Delivered",
      deliveredAt: new Date(),
    });
    await Payment.create({
      orderId: order._id,
      provider: "cod",
      amount: order.total,
      status: "pending",
      mode: "demo",
    });
    const request = () =>
      api
        .post("/api/v1/payments/refund")
        .set("Authorization", authHeader(users.superadmin.token))
        .send({
          orderId: order._id,
          amount: 60,
          reason: "Manual cash refund",
          idempotencyKey: "phase3-cash-refund-1",
        });
    const sameRefund = await Promise.all([request(), request()]);
    assert.deepEqual(
      sameRefund.map((result) => result.status),
      [200, 200],
    );
    assert.equal(
      await Payment.findOne({ orderId: order._id }).then((value) => value.refunds.length),
      1,
    );

    const overCap = await api
      .post("/api/v1/payments/refund")
      .set("Authorization", authHeader(users.superadmin.token))
      .send({
        orderId: order._id,
        amount: 50,
        reason: "Second cash refund",
        idempotencyKey: "phase3-cash-refund-2",
      });
    assert.equal(overCap.status, 400);
    assert.equal(
      await Payment.findOne({ orderId: order._id }).then((value) => value.refunds.length),
      1,
    );
  });

  it("enforces the return window and restocks only after inspection", async () => {
    const product = await createProduct(0);
    product.soldCount = 1;
    await product.save();
    const order = await createAccountOrder(users.customerA.user, product, {
      status: "Delivered",
      deliveredAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      paymentMethod: "razorpay",
      paymentStatus: "paid",
      stockDeducted: true,
      soldCountApplied: true,
    });
    await PaymentGateway.findOneAndUpdate(
      { provider: "razorpay" },
      {
        $set: {
          enabled: true,
          mode: "test",
          apiKey: "phase3-test-key",
          apiSecret: "phase3-test-secret",
        },
      },
      { upsert: true, returnDocument: "after" },
    );
    await Payment.create({
      orderId: order._id,
      provider: "razorpay",
      providerPaymentId: `pay-return-${sequence}`,
      amount: order.total,
      status: "captured",
      mode: "test",
    });
    const expired = await api
      .post("/api/v1/returns")
      .set("Authorization", authHeader(users.customerA.token))
      .send({
        orderId: order._id,
        orderItemId: String(order.items[0]._id),
        reason: "Size did not fit",
      });
    assert.equal(expired.status, 409);

    order.deliveredAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await order.save();
    const created = await api
      .post("/api/v1/returns")
      .set("Authorization", authHeader(users.customerA.token))
      .send({
        orderId: order._id,
        orderItemId: String(order.items[0]._id),
        reason: "Size did not fit",
      });
    assert.equal(created.status, 201);
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 0);

    for (const status of ["approved", "received", "inspected"]) {
      const updated = await api
        .patch(`/api/v1/returns/${created.body.data._id}`)
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ status });
      assert.equal(updated.status, 200);
    }
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 1);
    const refunded = await api
      .patch(`/api/v1/returns/${created.body.data._id}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ status: "refunded" });
    assert.equal(refunded.status, 200);
    assert.equal(refunded.body.data.status, "refunded");
    assert.equal(await Order.findById(order._id).then((value) => value.status), "Refunded");
    assert.equal(
      await Payment.findOne({ orderId: order._id }).then((value) => value.refunds[0].status),
      "processed",
    );
    assert.equal(await Product.findById(product._id).then((value) => value.stock), 1);
  });
});
