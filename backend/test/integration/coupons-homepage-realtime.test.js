/**
 * Coupon validation & cart safety, homepage & top-navbar ticker persistence,
 * RBAC enforcement, Cache-Control headers, and Socket.IO realtime broadcasts.
 */

import "../setup/env.js";

import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import { io as createClient } from "socket.io-client";
import { createApp } from "../../src/app.js";
import { closeRealtime, initRealtime } from "../../src/lib/realtime.js";
import { Category, Product } from "../../src/models/catalog.js";
import { Cart, Coupon } from "../../src/models/commerce.js";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { authHeader, seedTestUsers } from "../setup/harness.js";

let httpServer;
let baseUrl;
let app;
let users;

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

before(async () => {
  await startDatabase();
  users = await seedTestUsers();
  app = createApp();
  httpServer = createServer(app);
  initRealtime(httpServer, { rateLimitMaxEvents: 30, rateLimitWindowMs: 10_000 });
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const addr = httpServer.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await closeRealtime();
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await stopDatabase();
});

describe("Coupons validation and cart calculation", () => {
  let product;
  let category;

  before(async () => {
    category = await Category.create({
      name: "Shirts",
      slug: `shirts-${Date.now()}`,
      isActive: true,
    });
    product = await Product.create({
      name: "Linen Everyday Shirt",
      slug: `linen-everyday-shirt-${Date.now()}`,
      sku: `SHIRT-${Date.now()}`,
      categoryId: category._id,
      regularPrice: 1000,
      stock: 10,
      isActive: true,
    });
  });

  it("rejects percent > 100 and value <= 0 on create and update", async () => {
    const tooHighPercent = await request(app)
      .post("/api/v1/coupons")
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ code: "BAD500", type: "percent", value: 500, isActive: true });
    assert.equal(tooHighPercent.status, 400);

    const zeroValue = await request(app)
      .post("/api/v1/coupons")
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ code: "ZERO0", type: "percent", value: 0, isActive: true });
    assert.equal(zeroValue.status, 422);

    const validFixed = await request(app)
      .post("/api/v1/coupons")
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ code: "FLAT500", type: "fixed", value: 500, isActive: true });
    assert.equal(validFixed.status, 201);
    const couponId = validFixed.body.data._id;

    // Switching fixed 500 -> percent without lowering value must fail
    const badPatchType = await request(app)
      .patch(`/api/v1/coupons/${couponId}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ type: "percent" });
    assert.equal(badPatchType.status, 400);

    // Partial update keeping valid values must succeed without clobbering type/value
    const goodPatch = await request(app)
      .patch(`/api/v1/coupons/${couponId}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ description: "Flat ₹500 off" });
    assert.equal(goodPatch.status, 200);
    assert.equal(goodPatch.body.data.type, "fixed");
    assert.equal(goodPatch.body.data.value, 500);
  });

  it("applies valid percent and fixed coupons, removes coupons, and recovers from legacy misconfigured coupons", async () => {
    await request(app)
      .post("/api/v1/coupons")
      .set("Authorization", authHeader(users.superadmin.token))
      .send({
        code: "SAVE20",
        type: "percent",
        value: 20,
        minCartAmount: 1500,
        isActive: true,
      });

    await Cart.findOneAndUpdate(
      { userId: users.customerA.user._id },
      {
        $set: {
          userId: users.customerA.user._id,
          sessionId: "",
          items: [{ productId: product._id, quantity: 1 }],
          couponCode: "",
        },
      },
      { upsert: true },
    );

    // Min cart amount check reports the remaining difference (₹500), not full ₹1500
    const belowMin = await request(app)
      .post("/api/v1/cart/coupon")
      .set("Authorization", authHeader(users.customerA.token))
      .send({ code: "SAVE20" });
    assert.equal(belowMin.status, 400);
    assert.match(belowMin.body.message, /₹500/);

    // Increase quantity to 2 (subtotal = 2000) and apply SAVE20 (20% = 400)
    await Cart.updateOne(
      { userId: users.customerA.user._id },
      { $set: { "items.0.quantity": 2 } },
    );
    const appliedPercent = await request(app)
      .post("/api/v1/cart/coupon")
      .set("Authorization", authHeader(users.customerA.token))
      .send({ code: "SAVE20" });
    assert.equal(appliedPercent.status, 200);
    assert.equal(appliedPercent.body.data.couponCode, "SAVE20");
    assert.equal(appliedPercent.body.data.subtotal, 2000);
    assert.equal(appliedPercent.body.data.discount, 400);
    assert.equal(appliedPercent.body.data.total, 1600);

    // Apply fixed FLAT500 coupon
    const appliedFixed = await request(app)
      .post("/api/v1/cart/coupon")
      .set("Authorization", authHeader(users.customerA.token))
      .send({ code: "FLAT500" });
    assert.equal(appliedFixed.status, 200);
    assert.equal(appliedFixed.body.data.couponCode, "FLAT500");
    assert.equal(appliedFixed.body.data.discount, 500);
    assert.equal(appliedFixed.body.data.total, 1500);

    // Remove coupon returns recalculated cart totals
    const removed = await request(app)
      .delete("/api/v1/cart/coupon")
      .set("Authorization", authHeader(users.customerA.token));
    assert.equal(removed.status, 200);
    assert.equal(removed.body.data.couponCode, "");
    assert.equal(removed.body.data.discount, 0);
    assert.equal(removed.body.data.total, 2000);

    // Legacy misconfigured coupon directly in DB (percent: 500) must be rejected on apply and auto-cleared on GET /cart
    await Coupon.create({
      code: "ABC50",
      type: "percent",
      value: 500,
      isActive: true,
    });
    const badApply = await request(app)
      .post("/api/v1/cart/coupon")
      .set("Authorization", authHeader(users.customerA.token))
      .send({ code: "ABC50" });
    assert.equal(badApply.status, 400);

    await Cart.updateOne(
      { userId: users.customerA.user._id },
      { $set: { couponCode: "ABC50" } },
    );
    const recoveredCart = await request(app)
      .get("/api/v1/cart")
      .set("Authorization", authHeader(users.customerA.token));
    assert.equal(recoveredCart.status, 200);
    assert.equal(recoveredCart.body.data.couponCode, "");
    assert.equal(recoveredCart.body.data.discount, 0);
    assert.equal(recoveredCart.body.data.items.length, 1);
  });
});

describe("Homepage & ticker persistence, RBAC, and realtime broadcasts", () => {
  it("enforces auth and banners:update permission on /settings/ticker and /home", async () => {
    const unauthTicker = await request(app)
      .patch("/api/v1/settings/ticker")
      .send({
        enabled: true,
        text: "TEST",
        bgColor: "#b5472b",
        textColor: "#ffffff",
        accentColor: "#c9993f",
      });
    assert.equal(unauthTicker.status, 401);

    const staffHome = await request(app)
      .patch("/api/v1/home")
      .set("Authorization", authHeader(users.staff.token))
      .send({ showBanners: false });
    assert.equal(staffHome.status, 403);

    const customerTicker = await request(app)
      .patch("/api/v1/settings/ticker")
      .set("Authorization", authHeader(users.customerA.token))
      .send({
        enabled: true,
        text: "TEST",
        bgColor: "#b5472b",
        textColor: "#ffffff",
        accentColor: "#c9993f",
      });
    assert.equal(customerTicker.status, 403);
  });

  it("persists ticker & homepage updates to DB, sets Cache-Control: no-store, and broadcasts via Socket.IO", async () => {
    const publicSocket = await connectSocket(null);
    try {
      const tickerEventPromise = waitForEvent(publicSocket, "ticker:updated");
      const nextTicker = {
        enabled: true,
        text: "WINTER ARCHIVE • FLAT 25% OFF SITEWIDE",
        bgColor: "#1d3557",
        textColor: "#ffffff",
        accentColor: "#eab308",
        linkLabel: "EXPLORE",
        linkUrl: "/shop?discounted=true",
        direction: "ltr",
        speedSeconds: 20,
      };
      const patchTicker = await request(app)
        .patch("/api/v1/settings/ticker")
        .set("Authorization", authHeader(users.superadmin.token))
        .send(nextTicker);
      assert.equal(patchTicker.status, 200);

      const emittedTicker = await tickerEventPromise;
      assert.equal(emittedTicker.text, nextTicker.text);
      assert.equal(emittedTicker.bgColor, nextTicker.bgColor);

      const getTicker = await request(app).get("/api/v1/settings/ticker");
      assert.equal(getTicker.status, 200);
      assert.match(getTicker.headers["cache-control"] ?? "", /no-store/);
      assert.equal(getTicker.body.data.text, nextTicker.text);
      assert.equal(getTicker.body.data.direction, "ltr");

      const getSettings = await request(app).get("/api/v1/settings");
      assert.equal(getSettings.status, 200);
      assert.match(getSettings.headers["cache-control"] ?? "", /no-store/);
      assert.equal(getSettings.body.data.ticker.text, nextTicker.text);

      const homeEventPromise = waitForEvent(publicSocket, "home:updated");
      const nextHome = {
        featuredProductIds: [],
        featuredCategoryIds: [],
        showBanners: true,
        showNewArrivals: true,
        showFeatured: true,
        showBestSellers: true,
        showOffers: true,
        showBrands: true,
        showProcess: true,
        showReviews: true,
        offerTitle: "Winter Capsule Offers",
        offerDescription: "Handwoven essentials reduced for this weekend.",
      };
      const patchHome = await request(app)
        .patch("/api/v1/home")
        .set("Authorization", authHeader(users.superadmin.token))
        .send(nextHome);
      assert.equal(patchHome.status, 200);

      const emittedHome = await homeEventPromise;
      assert.equal(emittedHome.offerTitle, nextHome.offerTitle);

      const getHome = await request(app).get("/api/v1/home");
      assert.equal(getHome.status, 200);
      assert.match(getHome.headers["cache-control"] ?? "", /no-store/);
      assert.equal(getHome.body.data.sections.offerTitle, nextHome.offerTitle);
      assert.equal(getHome.body.data.ticker.text, nextTicker.text);
    } finally {
      publicSocket.disconnect();
    }
  });
});
