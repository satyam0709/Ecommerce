/**
 * Authenticated-only checkout security, guest-to-user cart merge,
 * and realtime Socket.IO event isolation tests.
 */

import "../setup/env.js";

import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import { io as createClient } from "socket.io-client";
import { createApp } from "../../src/app.js";
import { signJwt } from "../../src/lib/jwt.js";
import { closeRealtime, initRealtime } from "../../src/lib/realtime.js";
import { Cart, Invoice, Order, Payment } from "../../src/models/index.js";
import { Product } from "../../src/models/catalog.js";
import { Session, User } from "../../src/models/identity.js";
import { hashPassword } from "../../src/password-for-test.js";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { authHeader, seedTestUsers } from "../setup/harness.js";

let httpServer;
let baseUrl;
let app;
let users;
let product;

const shippingAddress = {
  fullName: "Verified Buyer",
  phone: "9876543210",
  line1: "42 Tailor Lane",
  line2: "Apt 4B",
  city: "Mumbai",
  state: "Maharashtra",
  postalCode: "400001",
  country: "India",
};

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const socket = createClient(baseUrl, {
      transports: ["websocket"],
      reconnection: false,
      auth: token ? { token } : {},
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error("Socket connect timeout"));
    }, 5000);
    socket.on("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on("connect_error", (err) => {
      clearTimeout(timer);
      socket.disconnect();
      reject(err);
    });
  });
}

function waitForEvent(socket, eventName, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for event "${eventName}"`));
    }, timeoutMs);
    socket.once(eventName, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

function assertNoEvent(socket, eventName, waitMs = 350) {
  return new Promise((resolve, reject) => {
    const onEvent = (payload) => {
      clearTimeout(timer);
      reject(new Error(`Unexpected event "${eventName}": ${JSON.stringify(payload)}`));
    };
    const timer = setTimeout(() => {
      socket.off(eventName, onEvent);
      resolve();
    }, waitMs);
    socket.once(eventName, onEvent);
  });
}

before(async () => {
  await startDatabase();
  users = await seedTestUsers();
  app = createApp();
  httpServer = createServer(app);
  initRealtime(httpServer, { rateLimitMaxEvents: 30, rateLimitWindowMs: 10_000 });
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const addr = httpServer.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  product = await Product.create({
    name: "Auth Guarded Merino Pullover",
    slug: "auth-guarded-merino-pullover",
    sku: "AUTH-MERINO-01",
    regularPrice: 1800,
    stock: 6,
    isActive: true,
    status: "published",
  });
});

after(async () => {
  await closeRealtime();
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await stopDatabase();
});

describe("Authenticated-only order placement & realtime cart/order sync", () => {
  it("blocks anonymous, forged, revoked, blocked, and unverified users from placing orders", async () => {
    const guestSid = "unauth-checkout-attempt";
    const cartAdd = await request(app)
      .post("/api/v1/cart/items")
      .set("X-Session-Id", guestSid)
      .send({ productId: String(product._id), quantity: 1 });
    assert.equal(cartAdd.status, 201);

    // 1) Anonymous checkout -> 401
    const anonRes = await request(app)
      .post("/api/v1/orders/checkout")
      .set("X-Session-Id", guestSid)
      .send({ shippingAddress, paymentMethod: "cod" });
    assert.equal(anonRes.status, 401);

    // 2) Forged / non-access JWT -> 401
    const guestLikeToken = signJwt(
      { sub: String(users.customerA.user._id), type: "guest-order" },
      process.env.JWT_SECRET,
      "1h",
    );
    const forgedRes = await request(app)
      .post("/api/v1/orders/checkout")
      .set("Authorization", `Bearer ${guestLikeToken}`)
      .send({ shippingAddress, paymentMethod: "cod" });
    assert.equal(forgedRes.status, 401);

    // 3) Revoked session token -> 401
    const hash = await hashPassword("Test1234!");
    const revokedSession = await Session.create({
      userId: users.customerA.user._id,
      familyId: `revoked-${Date.now()}`,
      refreshTokenHash: hash,
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 3600_000),
    });
    const revokedToken = signJwt(
      {
        sub: String(users.customerA.user._id),
        role: "customer",
        email: users.customerA.user.email,
        sid: String(revokedSession._id),
        type: "access",
      },
      process.env.JWT_SECRET,
      "1h",
    );
    const revokedRes = await request(app)
      .post("/api/v1/orders/checkout")
      .set("Authorization", `Bearer ${revokedToken}`)
      .send({ shippingAddress, paymentMethod: "cod" });
    assert.equal(revokedRes.status, 401);

    // 4) Unverified customer account -> 403
    const unverifiedUser = await User.create({
      name: "Unverified Shopper",
      email: "unverified-checkout@test.local",
      passwordHash: hash,
      role: "customer",
      isVerified: false,
      isActive: true,
      status: "active",
    });
    const unverifiedSession = await Session.create({
      userId: unverifiedUser._id,
      familyId: `unverified-${Date.now()}`,
      refreshTokenHash: hash,
      expiresAt: new Date(Date.now() + 3600_000),
    });
    const unverifiedToken = signJwt(
      {
        sub: String(unverifiedUser._id),
        role: "customer",
        email: unverifiedUser.email,
        sid: String(unverifiedSession._id),
        type: "access",
      },
      process.env.JWT_SECRET,
      "1h",
    );
    const unverifiedRes = await request(app)
      .post("/api/v1/orders/checkout")
      .set("Authorization", `Bearer ${unverifiedToken}`)
      .send({ shippingAddress, paymentMethod: "cod" });
    assert.equal(unverifiedRes.status, 403);

    // 5) Blocked customer account -> 403
    const blockedUser = await User.create({
      name: "Blocked Shopper",
      email: "blocked-checkout@test.local",
      passwordHash: hash,
      role: "customer",
      isVerified: true,
      isActive: false,
      status: "blocked",
    });
    const blockedSession = await Session.create({
      userId: blockedUser._id,
      familyId: `blocked-${Date.now()}`,
      refreshTokenHash: hash,
      expiresAt: new Date(Date.now() + 3600_000),
    });
    const blockedToken = signJwt(
      {
        sub: String(blockedUser._id),
        role: "customer",
        email: blockedUser.email,
        sid: String(blockedSession._id),
        type: "access",
      },
      process.env.JWT_SECRET,
      "1h",
    );
    const blockedRes = await request(app)
      .post("/api/v1/orders/checkout")
      .set("Authorization", `Bearer ${blockedToken}`)
      .send({ shippingAddress, paymentMethod: "cod" });
    assert.equal(blockedRes.status, 403);

    // Verify zero orders/payments were created and stock is unchanged
    assert.equal(await Order.countDocuments(), 0);
    assert.equal(await Payment.countDocuments(), 0);
    assert.equal((await Product.findById(product._id)).stock, 6);
  });

  it("merges pre-login guest cart on login, binds order strictly to authenticated user, and broadcasts realtime events", async () => {
    const mergeSid = `login-merge-${Date.now()}`;

    // Guest adds 2 units before signing in
    const guestCartRes = await request(app)
      .post("/api/v1/cart/items")
      .set("X-Session-Id", mergeSid)
      .send({ productId: String(product._id), quantity: 2 });
    assert.equal(guestCartRes.status, 201);

    // Connect sockets for admin, buyer (customerA), and unrelated customerB
    const adminSocket = await connectSocket(users.superadmin.token);
    const staffSocket = await connectSocket(users.staff.token);
    const buyerSocket = await connectSocket(users.customerA.token);
    const otherSocket = await connectSocket(users.customerB.token);

    try {
      const loginCartEvent = waitForEvent(buyerSocket, "cart:updated");

      // Customer A signs in via /api/v1/auth/login carrying the same X-Session-Id
      const loginRes = await request(app)
        .post("/api/v1/auth/login")
        .set("X-Session-Id", mergeSid)
        .send({
          identifier: users.customerA.user.email,
          password: "Test1234!",
        });
      assert.equal(loginRes.status, 200);
      const freshAccessToken = loginRes.body.data.accessToken;
      assert.ok(freshAccessToken);

      const mergedEvt = await loginCartEvent;
      assert.equal(mergedEvt.itemCount, 1);

      // Guest cart doc was atomically consumed & removed
      assert.equal(await Cart.countDocuments({ userId: null, sessionId: mergeSid }), 0);

      // User's authenticated cart now contains the 2 units
      const authedCart = await request(app)
        .get("/api/v1/cart")
        .set("Authorization", authHeader(freshAccessToken));
      assert.equal(authedCart.status, 200);
      assert.equal(authedCart.body.data.items.length, 1);
      assert.equal(authedCart.body.data.items[0].quantity, 2);

      // Place order while passing a spoofed shippingAddress.email -> backend MUST bind to customerA's account email
      const adminPlaced = waitForEvent(adminSocket, "order:placed");
      const buyerPlaced = waitForEvent(buyerSocket, "order:placed");
      const buyerCartCleared = waitForEvent(buyerSocket, "cart:updated");
      const noOtherPlaced = assertNoEvent(otherSocket, "order:placed");
      const noOtherCart = assertNoEvent(otherSocket, "cart:updated");

      const checkoutRes = await request(app)
        .post("/api/v1/orders/checkout")
        .set("Authorization", authHeader(freshAccessToken))
        .send({
          shippingAddress: {
            ...shippingAddress,
            email: "spoofed-other@attacker.local",
          },
          paymentMethod: "cod",
        });

      assert.equal(checkoutRes.status, 201);
      assert.equal(checkoutRes.body.data.lookupToken, undefined);

      const createdOrder = await Order.findById(checkoutRes.body.data.order._id).lean();
      assert.equal(String(createdOrder.userId), String(users.customerA.user._id));
      assert.equal(createdOrder.customer.email, users.customerA.user.email);
      const invoice = await Invoice.findOne({ orderId: createdOrder._id }).lean();
      assert.equal(invoice.invoiceNumber, createdOrder.invoiceNumber);
      assert.match(invoice.invoiceNumber, /^LL-INV-\d{4}-\d{6}$/u);
      assert.equal(invoice.total, createdOrder.total);
      assert.equal((await Product.findById(product._id)).stock, 4);

      const [adminEvt, buyerEvt, cartClearedEvt] = await Promise.all([
        adminPlaced,
        buyerPlaced,
        buyerCartCleared,
      ]);
      assert.equal(adminEvt.orderNumber, createdOrder.orderNumber);
      assert.equal(buyerEvt.orderNumber, createdOrder.orderNumber);
      assert.equal(cartClearedEvt.itemCount, 0);
      await Promise.all([noOtherPlaced, noOtherCart]);

      const customerStatusUpdate = await request(app)
        .patch(`/api/v1/orders/${createdOrder._id}/status`)
        .set("Authorization", authHeader(users.customerA.token))
        .send({ status: "Order Placed", location: "New Delhi" });
      assert.equal(customerStatusUpdate.status, 403);

      const insecureTrackingLink = await request(app)
        .patch(`/api/v1/orders/${createdOrder._id}/status`)
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ status: "Order Placed", trackingUrl: "http://carrier.test/track/123" });
      assert.equal(insecureTrackingLink.status, 422);

      const adminStatus = waitForEvent(adminSocket, "order:status");
      const staffStatus = waitForEvent(staffSocket, "order:status");
      const buyerStatus = waitForEvent(buyerSocket, "order:status");
      const noOtherStatus = assertNoEvent(otherSocket, "order:status");
      const trackingUpdate = await request(app)
        .patch(`/api/v1/orders/${createdOrder._id}/status`)
        .set("Authorization", authHeader(users.staff.token))
        .send({
          status: "Order Confirmed",
          note: "Parcel received at the sorting center",
          location: "New Delhi sorting center",
          courierName: "Example Courier",
          trackingNumber: "EX123456789",
          trackingUrl: "https://carrier.test/track/EX123456789",
        });
      assert.equal(trackingUpdate.status, 200);
      assert.equal(trackingUpdate.body.data.status, "Order Confirmed");
      assert.equal(trackingUpdate.body.data.trackingNumber, "EX123456789");
      assert.equal(trackingUpdate.body.data.timeline.at(-1).location, "New Delhi sorting center");

      const [adminUpdate, staffUpdate, buyerUpdate] = await Promise.all([
        adminStatus,
        staffStatus,
        buyerStatus,
      ]);
      for (const payload of [adminUpdate, staffUpdate, buyerUpdate]) {
        assert.equal(payload.orderId, String(createdOrder._id));
        assert.equal(payload.trackingNumber, "EX123456789");
        assert.equal(payload.latestEvent.location, "New Delhi sorting center");
        assert.equal(
          new Date(payload.latestEvent.at).getTime(),
          new Date(trackingUpdate.body.data.timeline.at(-1).at).getTime(),
        );
      }
      await noOtherStatus;

      await Order.updateOne({ _id: createdOrder._id }, { $set: { status: "Out for Delivery" } });
      const delivered = await request(app)
        .patch(`/api/v1/orders/${createdOrder._id}/status`)
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ status: "Delivered", location: "Delivered to customer" });
      assert.equal(delivered.status, 200);
      const deliveredOrder = await Order.findById(createdOrder._id).lean();
      const deliveredEvent = deliveredOrder.timeline.at(-1);
      assert.equal(deliveredEvent.status, "Delivered");
      assert.equal(
        new Date(deliveredOrder.deliveredAt).getTime(),
        new Date(deliveredEvent.at).getTime(),
      );
    } finally {
      adminSocket.disconnect();
      staffSocket.disconnect();
      buyerSocket.disconnect();
      otherSocket.disconnect();
    }
  });
});
