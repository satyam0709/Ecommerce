/**
 * Phase 4 – Real-time (Socket.IO) security & event routing tests.
 */

import "../setup/env.js";

import assert from "node:assert/strict";
import { createServer } from "node:http";
import { before, after, describe, it } from "node:test";
import request from "supertest";
import { io as createClient } from "socket.io-client";
import { createApp } from "../../src/app.js";
import { closeRealtime, initRealtime } from "../../src/lib/realtime.js";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { seedTestUsers, authHeader } from "../setup/harness.js";
import { Product, User, Session, Order, Payment, Role } from "../../src/models/index.js";
import { signJwt } from "../../src/lib/jwt.js";
import { env } from "../../src/config/env.js";
import { hashPassword } from "../../src/lib/password.js";
import { capturePayment, failPayment } from "../../src/services/payment-state.js";

let httpServer;
let baseUrl;
let app;
let users;
let product;

function connectSocket(token, extraAuth = {}) {
  return new Promise((resolve, reject) => {
    const socket = createClient(baseUrl, {
      transports: ["websocket"],
      reconnection: false,
      auth: {
        ...(token ? { token } : {}),
        ...extraAuth,
      },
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
  initRealtime(httpServer, { rateLimitMaxEvents: 10, rateLimitWindowMs: 10_000 });
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const addr = httpServer.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  product = await Product.create({
    name: "Realtime Linen Shirt",
    slug: "realtime-linen-shirt",
    sku: "RT-SHIRT-01",
    regularPrice: 2400,
    salePrice: 2000,
    stock: 8,
    lowStockThreshold: 5,
    isActive: true,
    status: "published",
  });
});

after(async () => {
  await closeRealtime();
  await new Promise((resolve) => httpServer.close(resolve));
  await stopDatabase();
});

describe("Phase 4: Socket.IO authentication and security", () => {
  it("rejects handshake with invalid access token", async () => {
    await assert.rejects(
      () => connectSocket("invalid.jwt.token"),
      (err) => err instanceof Error,
    );
  });

  it("rejects anonymous handshake when requireAuth is true", async () => {
    await assert.rejects(
      () => connectSocket(null, { requireAuth: true }),
      (err) => err instanceof Error,
    );
  });

  it("allows anonymous socket to subscribe to product:stock only", async () => {
    const anon = await connectSocket(null);
    const admin = await connectSocket(users.superadmin.token);
    try {
      const subAck = await new Promise((resolve) => {
        anon.emit("product:subscribe", { productId: String(product._id) }, resolve);
      });
      assert.equal(subAck.ok, true);

      const stockPromise = waitForEvent(anon, "product:stock");
      const lowStockAdmin = waitForEvent(admin, "inventory:low-stock");
      const noLowStockAnon = assertNoEvent(anon, "inventory:low-stock");

      // Adjust stock from 8 -> 4 (triggers low-stock since threshold is 5)
      const res = await request(app)
        .post("/api/v1/inventory/adjust")
        .set("Authorization", authHeader(users.superadmin.token))
        .send({
          productId: String(product._id),
          quantity: -4,
          type: "adjustment",
          reason: "Test stock drop",
        });
      assert.equal(res.status, 200);

      const stockEvt = await stockPromise;
      assert.equal(stockEvt.productId, String(product._id));
      assert.equal(stockEvt.stock, 4);
      assert.equal(stockEvt.inStock, true);

      const lowEvt = await lowStockAdmin;
      assert.equal(lowEvt.productId, String(product._id));
      assert.equal(lowEvt.stock, 4);

      await noLowStockAnon;
    } finally {
      anon.disconnect();
      admin.disconnect();
    }
  });

  it("enforces role permissions on inventory:out-of-stock", async () => {
    // Create a restricted staff user via Role with only orders:view (NOT inventory:view)
    const passwordHash = await hashPassword("Password123!");
    const ordersOnlyRole = await Role.create({
      name: "Orders Only",
      slug: "orders-only",
      permissions: ["orders:view"],
    });
    const restrictedStaff = await User.create({
      name: "Orders Only Staff",
      email: "orders-only@test.local",
      passwordHash,
      role: "staff",
      roleRef: ordersOnlyRole._id,
      permissions: [],
      isVerified: true,
      isActive: true,
      status: "active",
    });
    const session = await Session.create({
      userId: restrictedStaff._id,
      familyId: "fam-rt-1",
      refreshTokenHash: "dummy-hash-" + Date.now(),
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    const restrictedToken = signJwt(
      {
        sub: String(restrictedStaff._id),
        sid: String(session._id),
        role: "admin",
        email: restrictedStaff.email,
        type: "access",
      },
      env.JWT_SECRET,
      "1h",
    );

    const restrictedSocket = await connectSocket(restrictedToken);
    const adminSocket = await connectSocket(users.superadmin.token);
    try {
      const outAdmin = waitForEvent(adminSocket, "inventory:out-of-stock");
      const noOutRestricted = assertNoEvent(restrictedSocket, "inventory:out-of-stock");

      // Adjust stock from 4 -> 0
      const res = await request(app)
        .post("/api/v1/inventory/adjust")
        .set("Authorization", authHeader(users.superadmin.token))
        .send({
          productId: String(product._id),
          quantity: -4,
          type: "adjustment",
          reason: "Sold out",
        });
      assert.equal(res.status, 200);

      const evt = await outAdmin;
      assert.equal(evt.stock, 0);
      await noOutRestricted;

      // Restore stock to 10 for subsequent tests
      await request(app)
        .post("/api/v1/inventory/adjust")
        .set("Authorization", authHeader(users.superadmin.token))
        .send({
          productId: String(product._id),
          quantity: 10,
          type: "adjustment",
          reason: "Restock",
        });
    } finally {
      restrictedSocket.disconnect();
      adminSocket.disconnect();
    }
  });

  it("rate-limits noisy socket clients", async () => {
    const client = await connectSocket(null);
    try {
      const disconnected = new Promise((resolve) => {
        client.on("disconnect", (reason) => resolve(reason));
      });
      for (let i = 0; i < 18; i += 1) {
        client.emit("product:subscribe", { productId: String(product._id) });
      }
      const reason = await Promise.race([
        disconnected,
        new Promise((_, reject) => setTimeout(() => reject(new Error("Did not disconnect")), 3000)),
      ]);
      assert.ok(reason);
    } finally {
      client.disconnect();
    }
  });
});

describe("Phase 4: Order, payment, and content real-time events", () => {
  it("emits order:placed to staff with orders:view and order:status only to owner + admin", async () => {
    const staffSocket = await connectSocket(users.staff.token);
    const custASocket = await connectSocket(users.customerA.token);
    const custBSocket = await connectSocket(users.customerB.token);

    try {
      const placedPromise = waitForEvent(staffSocket, "order:placed");
      const noPlacedCustB = assertNoEvent(custBSocket, "order:placed");

      const cartRes = await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", authHeader(users.customerA.token))
        .send({ productId: String(product._id), quantity: 1 });
      assert.equal(cartRes.status, 201);

      const orderRes = await request(app)
        .post("/api/v1/orders/checkout")
        .set("Authorization", authHeader(users.customerA.token))
        .send({
          shippingAddress: {
            fullName: users.customerA.user.name,
            phone: "9999999999",
            line1: "123 Test St",
            city: "Mumbai",
            state: "MH",
            postalCode: "400001",
            country: "IN",
          },
          paymentMethod: "cod",
        });
      assert.equal(orderRes.status, 201, JSON.stringify(orderRes.body));
      const orderId = orderRes.body.data.order._id;

      const placedEvt = await placedPromise;
      assert.equal(placedEvt.orderId, orderId);
      await noPlacedCustB;

      // Now update status -> customer A & staff receive it, customer B does NOT
      const statusCustA = waitForEvent(custASocket, "order:status");
      const statusStaff = waitForEvent(staffSocket, "order:status");
      const noStatusCustB = assertNoEvent(custBSocket, "order:status");

      const patchRes = await request(app)
        .patch(`/api/v1/orders/${orderId}/status`)
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ status: "Order Confirmed", note: "Confirmed for dispatch" });
      assert.equal(patchRes.status, 200);

      const evtA = await statusCustA;
      const evtS = await statusStaff;
      assert.equal(evtA.status, "Order Confirmed");
      assert.equal(evtS.status, "Order Confirmed");
      await noStatusCustB;
    } finally {
      staffSocket.disconnect();
      custASocket.disconnect();
      custBSocket.disconnect();
    }
  });

  it("emits payment:confirmed and payment:failed to owner and admin only", async () => {
    const adminSocket = await connectSocket(users.superadmin.token);
    const custASocket = await connectSocket(users.customerA.token);
    const custBSocket = await connectSocket(users.customerB.token);

    try {
      const order1 = await Order.create({
        orderNumber: "ORD-PAY-RT-1",
        invoiceNumber: "INV-PAY-RT-1",
        userId: users.customerA.user._id,
        customer: {
          name: users.customerA.user.name,
          email: users.customerA.user.email,
          phone: "9999999999",
        },
        shippingAddress: {
          fullName: users.customerA.user.name,
          phone: "9999999999",
          line1: "123 St",
          city: "Mumbai",
          state: "MH",
          postalCode: "400001",
          country: "IN",
        },
        billingAddress: {
          fullName: users.customerA.user.name,
          phone: "9999999999",
          line1: "123 St",
          city: "Mumbai",
          state: "MH",
          postalCode: "400001",
          country: "IN",
        },
        items: [
          {
            productId: product._id,
            name: product.name,
            sku: product.sku,
            price: 2000,
            quantity: 1,
            total: 2000,
          },
        ],
        subtotal: 2000,
        total: 2000,
        paymentMethod: "razorpay",
        paymentStatus: "pending",
      });
      const payment1 = await Payment.create({
        orderId: order1._id,
        provider: "razorpay",
        amount: 2000,
        currency: "INR",
        status: "pending",
      });

      const confCustA = waitForEvent(custASocket, "payment:confirmed");
      const confAdmin = waitForEvent(adminSocket, "payment:confirmed");
      const noConfCustB = assertNoEvent(custBSocket, "payment:confirmed");

      await capturePayment({ paymentId: payment1._id, providerPaymentId: "pay_rt_1" });
      assert.equal((await confCustA).orderId, String(order1._id));
      assert.equal((await confAdmin).status, "captured");
      await noConfCustB;

      const order2 = await Order.create({
        orderNumber: "ORD-PAY-RT-2",
        invoiceNumber: "INV-PAY-RT-2",
        userId: users.customerA.user._id,
        customer: {
          name: users.customerA.user.name,
          email: users.customerA.user.email,
          phone: "9999999999",
        },
        shippingAddress: {
          fullName: users.customerA.user.name,
          phone: "9999999999",
          line1: "123 St",
          city: "Mumbai",
          state: "MH",
          postalCode: "400001",
          country: "IN",
        },
        billingAddress: {
          fullName: users.customerA.user.name,
          phone: "9999999999",
          line1: "123 St",
          city: "Mumbai",
          state: "MH",
          postalCode: "400001",
          country: "IN",
        },
        items: [
          {
            productId: product._id,
            name: product.name,
            sku: product.sku,
            price: 2000,
            quantity: 1,
            total: 2000,
          },
        ],
        subtotal: 2000,
        total: 2000,
        paymentMethod: "razorpay",
        paymentStatus: "pending",
      });
      const payment2 = await Payment.create({
        orderId: order2._id,
        provider: "razorpay",
        amount: 2000,
        currency: "INR",
        status: "pending",
      });

      const failCustA = waitForEvent(custASocket, "payment:failed");
      const failAdmin = waitForEvent(adminSocket, "payment:failed");
      const noFailCustB = assertNoEvent(custBSocket, "payment:failed");

      await failPayment({ paymentId: payment2._id, reason: "Card declined" });
      assert.equal((await failCustA).orderId, String(order2._id));
      assert.equal((await failAdmin).status, "failed");
      await noFailCustB;
    } finally {
      adminSocket.disconnect();
      custASocket.disconnect();
      custBSocket.disconnect();
    }
  });

  it("emits review:created and contact:created to admins with matching permission", async () => {
    const adminSocket = await connectSocket(users.superadmin.token);
    const custSocket = await connectSocket(users.customerA.token);
    try {
      const reviewAdmin = waitForEvent(adminSocket, "review:created");
      const noReviewCust = assertNoEvent(custSocket, "review:created");

      const revRes = await request(app)
        .post("/api/v1/reviews")
        .set("Authorization", authHeader(users.customerA.token))
        .send({
          productId: String(product._id),
          name: "Customer A",
          rating: 5,
          comment: "Amazing fabric quality!",
        });
      assert.equal(revRes.status, 201);
      assert.equal((await reviewAdmin).rating, 5);
      await noReviewCust;

      const contactAdmin = waitForEvent(adminSocket, "contact:created");
      const noContactCust = assertNoEvent(custSocket, "contact:created");

      const contactRes = await request(app).post("/api/v1/contact").send({
        name: "Visitor",
        email: "visitor@test.local",
        subject: "Sizing question",
        message: "Do you carry tall sizes for linen shirts?",
      });
      assert.equal(contactRes.status, 201);
      assert.equal((await contactAdmin).subject, "Sizing question");
      await noContactCust;
    } finally {
      adminSocket.disconnect();
      custSocket.disconnect();
    }
  });
});

describe("Phase 4: Token refresh, logout, and deactivation", () => {
  it("re-checks permissions on auth:refresh and disconnects on logout-all", async () => {
    const custSocket = await connectSocket(users.customerB.token);
    try {
      const refreshAck = await new Promise((resolve) => {
        custSocket.emit("auth:refresh", { token: users.customerB.token }, resolve);
      });
      assert.equal(refreshAck.ok, true);

      const revokedPromise = waitForEvent(custSocket, "auth:revoked");
      const disconnectedPromise = new Promise((resolve) => {
        custSocket.on("disconnect", resolve);
      });

      const logoutRes = await request(app)
        .post("/api/v1/auth/logout-all")
        .set("Authorization", authHeader(users.customerB.token));
      assert.equal(logoutRes.status, 200);

      const revokedEvt = await revokedPromise;
      assert.equal(revokedEvt.reason, "logout_all");
      await disconnectedPromise;
    } finally {
      custSocket.disconnect();
    }
  });

  it("disconnects active user sockets when account is deactivated", async () => {
    // Re-seed or use a fresh customer to deactivate
    const passwordHash = await hashPassword("Password123!");
    const target = await User.create({
      name: "Deactivate Target",
      email: "deactivate-rt@test.local",
      passwordHash,
      role: "customer",
      isVerified: true,
      isActive: true,
      status: "active",
    });
    const session = await Session.create({
      userId: target._id,
      familyId: "fam-rt-2",
      refreshTokenHash: "deact-hash-" + Date.now(),
      expiresAt: new Date(Date.now() + 86_400_000),
    });
    const token = signJwt(
      {
        sub: String(target._id),
        sid: String(session._id),
        role: "customer",
        email: target.email,
        type: "access",
      },
      env.JWT_SECRET,
      "1h",
    );

    const targetSocket = await connectSocket(token);
    try {
      const revokedPromise = waitForEvent(targetSocket, "auth:revoked");
      const disconnectedPromise = new Promise((resolve) => {
        targetSocket.on("disconnect", resolve);
      });

      const patchRes = await request(app)
        .patch(`/api/v1/users/customers/${target._id}`)
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ isActive: false });
      assert.equal(patchRes.status, 200);

      const revokedEvt = await revokedPromise;
      assert.equal(revokedEvt.reason, "account_deactivated");
      await disconnectedPromise;
    } finally {
      targetSocket.disconnect();
    }
  });
});
