/**
 * Phase 1 – Critical security fixes regression tests.
 */

import "../setup/env.js";

import assert from "node:assert/strict";
import { afterEach, before, after, describe, it } from "node:test";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { api, seedTestUsers, authHeader } from "../setup/harness.js";
import {
  Order,
  Category,
  Brand,
  Product,
  Review,
  Payment,
  ReturnRequest,
  ShippingMethod,
} from "../../src/models/index.js";
import { Setting } from "../../src/models/system.js";
import { computeTotals } from "../../src/services/cart.js";

let users;
let orderA;

before(async () => {
  await startDatabase();
  users = await seedTestUsers();
  orderA = await Order.create({
    orderNumber: "ORD-TEST-001",
    invoiceNumber: "INV-TEST-001",
    userId: users.customerA.user._id,
    customer: {
      name: users.customerA.user.name,
      email: users.customerA.user.email,
      phone: "9999999999",
    },
    shippingAddress: {
      fullName: users.customerA.user.name,
      phone: "9999999999",
      line1: "123 Test St",
      city: "Mumbai",
      state: "MH",
      postalCode: "400001",
      country: "IN",
    },
    billingAddress: {
      fullName: users.customerA.user.name,
      phone: "9999999999",
      line1: "123 Test St",
      city: "Mumbai",
      state: "MH",
      postalCode: "400001",
      country: "IN",
    },
    items: [
      {
        productId: users.customerA.user._id,
        name: "Test Garment",
        sku: "TEST-001",
        price: 1000,
        quantity: 1,
        total: 1000,
      },
    ],
    subtotal: 1000,
    total: 1000,
    paymentMethod: "cod",
  });
});

after(async () => {
  await stopDatabase();
});

describe("Phase 1.1: Invoice and order ownership", () => {
  it("customer B cannot view customer A's order (404)", async () => {
    const res = await api
      .get(`/api/v1/orders/${orderA._id}`)
      .set("Authorization", authHeader(users.customerB.token));
    assert.equal(res.status, 404);
  });

  it("customer B cannot download customer A's invoice (404)", async () => {
    const res = await api
      .get(`/api/v1/orders/${orderA._id}/invoice.pdf`)
      .set("Authorization", authHeader(users.customerB.token));
    assert.equal(res.status, 404);
  });

  it("customer A can download their own invoice (200)", async () => {
    const res = await api
      .get(`/api/v1/orders/${orderA._id}/invoice.pdf`)
      .set("Authorization", authHeader(users.customerA.token));
    assert.equal(res.status, 200);
  });

  it("superadmin can download customer A's invoice (200)", async () => {
    const res = await api
      .get(`/api/v1/orders/${orderA._id}/invoice.pdf`)
      .set("Authorization", authHeader(users.superadmin.token));
    assert.equal(res.status, 200);
  });
});

describe("Phase 1.2: Public visibility rules", () => {
  let inactiveCat;
  let inactiveBrand;
  let inactiveProduct;
  let pendingReview;

  before(async () => {
    inactiveCat = await Category.create({
      name: "Hidden Category",
      slug: "hidden-category",
      isActive: false,
    });
    inactiveBrand = await Brand.create({
      name: "Hidden Brand",
      slug: "hidden-brand",
      isActive: false,
    });
    inactiveProduct = await Product.create({
      name: "Hidden Product",
      slug: "hidden-product",
      sku: "HIDDEN-001",
      regularPrice: 500,
      isActive: false,
      status: "draft",
    });
    pendingReview = await Review.create({
      productId: inactiveProduct._id,
      userId: users.customerA.user._id,
      name: "Customer A",
      rating: 5,
      comment: "Pending review",
      status: "pending",
    });
  });

  it("public GET /categories?isActive=false does not return inactive categories", async () => {
    const res = await api.get("/api/v1/categories?isActive=false");
    assert.equal(res.status, 200);
    const ids = (res.body.data || []).map((c) => String(c._id));
    assert.ok(!ids.includes(String(inactiveCat._id)));
  });

  it("public GET /brands?isActive=false does not return inactive brands", async () => {
    const res = await api.get("/api/v1/brands?isActive=false");
    assert.equal(res.status, 200);
    const ids = (res.body.data || []).map((b) => String(b._id));
    assert.ok(!ids.includes(String(inactiveBrand._id)));
  });

  it("public GET /products?isActive=false does not return inactive products", async () => {
    const res = await api.get("/api/v1/products?isActive=false");
    assert.equal(res.status, 200);
    const ids = (res.body.data || []).map((p) => String(p._id));
    assert.ok(!ids.includes(String(inactiveProduct._id)));
  });

  it("public GET /reviews?status=pending does not return pending reviews", async () => {
    const res = await api.get("/api/v1/reviews?status=pending");
    assert.equal(res.status, 200);
    const ids = (res.body.data || []).map((r) => String(r._id));
    assert.ok(!ids.includes(String(pendingReview._id)));
  });
});

describe("Phase 1.3: Module-level permission enforcement", () => {
  it("staff without coupons:view cannot GET /api/v1/coupons (403)", async () => {
    const res = await api
      .get("/api/v1/coupons")
      .set("Authorization", authHeader(users.staff.token));
    assert.equal(res.status, 403);
  });

  it("staff without taxes:view cannot GET /api/v1/tax (403)", async () => {
    const res = await api.get("/api/v1/tax").set("Authorization", authHeader(users.staff.token));
    assert.equal(res.status, 403);
  });

  it("manager with coupons:view can GET /api/v1/coupons (200)", async () => {
    const res = await api
      .get("/api/v1/coupons")
      .set("Authorization", authHeader(users.manager.token));
    assert.equal(res.status, 200);
  });

  it("staff without payments:view cannot read gateway configuration", async () => {
    const res = await api
      .get("/api/v1/payments/gateways")
      .set("Authorization", authHeader(users.staff.token));
    assert.equal(res.status, 403);
  });
});

describe("Phase 1.5: Return refunds", () => {
  it("does not mark a return refunded without a matching payment", async () => {
    const item = orderA.items[0];
    const request = await ReturnRequest.create({
      orderId: orderA._id,
      orderItemId: String(item._id),
      userId: users.customerA.user._id,
      productId: item.productId,
      reason: "Changed my mind",
      status: "inspected",
      refundAmount: item.total,
    });
    const res = await api
      .patch(`/api/v1/returns/${request._id}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ status: "refunded", refundAmount: 999999 });
    assert.equal(res.status, 404);
    const updated = await ReturnRequest.findById(request._id).lean();
    assert.equal(updated.status, "inspected");
  });

  it("records manual refunds as pending and prevents duplicate refund attempts", async () => {
    orderA.status = "Delivered";
    await orderA.save();
    const item = orderA.items[0];
    const request = await ReturnRequest.create({
      orderId: orderA._id,
      orderItemId: String(item._id),
      userId: users.customerA.user._id,
      productId: item.productId,
      reason: "Changed my mind",
      status: "inspected",
      refundAmount: item.total,
    });
    await Payment.create({
      orderId: orderA._id,
      provider: "cod",
      amount: item.total,
      status: "captured",
      mode: "live",
    });
    const first = await api
      .patch(`/api/v1/returns/${request._id}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ status: "refunded", refundAmount: item.total * 10 });
    assert.equal(first.status, 200);
    assert.equal(first.body.data.status, "refund-pending");
    assert.equal(Number(first.body.data.refundAmount), Number(item.total));
    const updatedOrder = await Order.findById(orderA._id).lean();
    assert.notEqual(updatedOrder.status, "Refunded");
    const second = await api
      .patch(`/api/v1/returns/${request._id}`)
      .set("Authorization", authHeader(users.superadmin.token))
      .send({ status: "refunded" });
    assert.equal(second.status, 409);
    const payment = await Payment.findOne({ orderId: orderA._id }).lean();
    assert.equal(payment.refunds.length, 1);
    assert.equal(payment.refunds[0].status, "pending");
  });
});

describe("Phase 1.6: Server-side shipping", () => {
  const lines = [
    {
      productId: "000000000000000000000001",
      categoryId: "",
      lineTotal: 1000,
      hsnCode: "",
    },
  ];

  afterEach(async () => {
    await ShippingMethod.deleteMany({});
  });

  it("rejects inactive shipping methods", async () => {
    const method = await ShippingMethod.create({
      name: "Inactive",
      price: 99,
      pincodes: ["400001"],
      isActive: false,
    });
    await assert.rejects(
      computeTotals({
        lines,
        shippingMethodId: String(method._id),
        shippingPostalCode: "400001",
        shippingState: "Maharashtra",
      }),
    );
  });

  it("rejects shipping methods that do not serve the checkout address", async () => {
    const method = await ShippingMethod.create({
      name: "Mumbai only",
      price: 99,
      pincodes: ["400001"],
      isActive: true,
    });

    await assert.rejects(
      computeTotals({
        lines,
        shippingMethodId: String(method._id),
        shippingPostalCode: "110001",
        shippingState: "Delhi",
      }),
    );
  });

  it("rejects unknown shipping method IDs", async () => {
    await assert.rejects(
      computeTotals({
        lines,
        shippingMethodId: "000000000000000000000099",
        shippingPostalCode: "400001",
        shippingState: "Maharashtra",
      }),
    );
  });

  it("uses configured default shipping when the client omits a method", async () => {
    await Setting.findOneAndUpdate(
      { key: "shipping" },
      { $set: { value: { defaultCharge: 75, freeShippingThreshold: 5000 } } },
      { upsert: true },
    );
    const totals = await computeTotals({ lines, shippingState: "Delhi" });
    assert.equal(totals.shippingCharges, 75);
  });
});
