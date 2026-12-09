import "../setup/env.js";

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { Order, Payment } from "../../src/models/commerce.js";
import { Invoice } from "../../src/models/invoice.js";
import { removeUpload, storeDataUrl } from "../../src/lib/upload.js";
import { Setting } from "../../src/models/system.js";
import { createInvoicePdf, closeInvoiceBrowser } from "../../src/services/invoice-pdf.js";
import { ensureInvoiceForOrder } from "../../src/services/invoices.js";
import { renderInvoiceHtml } from "../../src/services/invoice-template.js";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { api, authHeader, seedTestUsers } from "../setup/harness.js";

let users;

async function createOrder(user, overrides = {}) {
  return Order.create({
    orderNumber: `INV-TEST-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId: user._id,
    customer: { name: "Invoice Customer", email: user.email, mobile: "9876543210" },
    billingAddress: {
      fullName: "Billing Customer",
      phone: "9876543210",
      line1: "18 Studio Road",
      city: "Jaipur",
      state: "Rajasthan",
      postalCode: "302001",
      country: "India",
    },
    shippingAddress: {
      fullName: "Shipping Customer",
      phone: "9876543210",
      line1: "42 Loom Street",
      city: "Jaipur",
      state: "Rajasthan",
      postalCode: "302001",
      country: "India",
    },
    items: [
      {
        productId: user._id,
        name: "Linen Shirt",
        sku: "LINEN-01",
        variantSku: "LINEN-01-M",
        size: "M",
        color: "Olive",
        hsnCode: "620520",
        price: 1000,
        quantity: 2,
        discount: 250,
        tax: 315,
        total: 2065,
      },
    ],
    subtotal: 2000,
    discount: 250,
    couponCode: "STYLE20",
    shippingCharges: 80,
    taxBreakdown: {
      taxableAmount: 1750,
      cgst: 157.5,
      sgst: 157.5,
      igst: 0,
      total: 315,
    },
    total: 2145,
    paymentMethod: "razorpay",
    paymentStatus: "pending",
    ...overrides,
  });
}

before(async () => {
  await startDatabase();
  users = await seedTestUsers();
});

after(async () => {
  await closeInvoiceBrowser();
  await stopDatabase();
});

describe("Persistent invoices", () => {
  it("allocates sequential invoice numbers and snapshots discounted order totals", async () => {
    const firstOrder = await createOrder(users.customerA.user);
    const firstInvoice = await ensureInvoiceForOrder(firstOrder._id);
    const secondOrder = await createOrder(users.customerB.user);
    const secondInvoice = await ensureInvoiceForOrder(secondOrder._id);
    await Payment.create({
      orderId: firstOrder._id,
      provider: "razorpay",
      providerOrderId: "order-provider-123",
      providerPaymentId: "payment-provider-456",
      method: "card",
      amount: firstOrder.total,
      status: "captured",
    });
    firstOrder.paymentStatus = "paid";
    await firstOrder.save();
    const refreshedInvoice = await ensureInvoiceForOrder(firstOrder._id);
    const parallelOrders = await Promise.all([
      createOrder(users.customerA.user),
      createOrder(users.customerB.user),
    ]);
    const parallelInvoices = await Promise.all(
      parallelOrders.map((order) => ensureInvoiceForOrder(order._id)),
    );

    const firstSequence = Number(firstInvoice.invoiceNumber.split("-").at(-1));
    const secondSequence = Number(secondInvoice.invoiceNumber.split("-").at(-1));
    assert.equal(secondSequence, firstSequence + 1);
    assert.equal(
      new Set(parallelInvoices.map((invoice) => invoice.invoiceNumber)).size,
      parallelInvoices.length,
    );
    assert.equal(firstInvoice.subtotal, 2000);
    assert.equal(firstInvoice.discount, 250);
    assert.equal(firstInvoice.couponCode, "STYLE20");
    assert.equal(firstInvoice.taxBreakdown.total, 315);
    assert.equal(firstInvoice.shippingCharges, 80);
    assert.equal(firstInvoice.total, 2145);
    assert.equal(firstInvoice.items[0].total, 2065);
    assert.equal(refreshedInvoice.paymentStatus, "paid");
    assert.equal(refreshedInvoice.paymentChannel, "card");
    assert.equal(refreshedInvoice.paymentReference, "payment-provider-456");
    assert.equal(await Invoice.countDocuments({ orderId: firstOrder._id }), 1);
    assert.equal((await Order.findById(firstOrder._id)).invoiceNumber, firstInvoice.invoiceNumber);
  });

  it("renders escaped HTML with the billing, shipping, item, coupon, tax, and payment snapshots", async () => {
    const order = await createOrder(users.customerA.user);
    order.items[0].name = "<script>alert(1)</script>";
    await order.save();
    await Payment.create({
      orderId: order._id,
      provider: "razorpay",
      providerPaymentId: '<img src=x onerror="alert(1)">',
      method: "card",
      amount: order.total,
      status: "captured",
    });
    const invoice = await ensureInvoiceForOrder(order._id);
    const html = await renderInvoiceHtml(invoice);

    assert.match(html, /Loom &amp; Line · Accounts/u);
    assert.match(html, /Billing Customer/u);
    assert.match(html, new RegExp(`Email: ${users.customerA.user.email}`, "u"));
    assert.match(html, /Shipping Customer/u);
    assert.match(html, /STYLE20/u);
    assert.match(html, /CGST/u);
    assert.match(html, /razorpay/u);
    assert.match(html, /Paid via: <strong>card<\/strong>/u);
    assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/u);
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/u);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/u);
  });

  it("embeds the configured first-party logo from the invoice snapshot", async () => {
    const originalSetting = await Setting.findOne({ key: "site" }).lean();
    const logoPath = await storeDataUrl(
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "invoice-logo",
    );
    try {
      await Setting.findOneAndUpdate(
        { key: "site" },
        { $set: { value: { name: "Loom Logo Test", logo: logoPath } } },
        { upsert: true },
      );
      const order = await createOrder(users.customerA.user);
      const invoice = await ensureInvoiceForOrder(order._id);
      const html = await renderInvoiceHtml(invoice);

      assert.equal(invoice.seller.logoPath, logoPath);
      assert.match(html, /<img class="mark" src="data:image\/png;base64,/u);
      assert.match(html, /alt="Loom Logo Test logo"/u);
    } finally {
      if (originalSetting) {
        await Setting.updateOne(
          { _id: originalSetting._id },
          { $set: { value: originalSetting.value } },
        );
      } else {
        await Setting.deleteOne({ key: "site" });
      }
      await removeUpload(logoPath);
    }
  });

  it("secures invoice listing and serves customer and admin invoice views and PDFs", async () => {
    const order = await createOrder(users.customerA.user);
    const invoice = await ensureInvoiceForOrder(order._id);

    const anonymousList = await api.get("/api/v1/invoices");
    assert.equal(anonymousList.status, 401);

    const customerList = await api
      .get("/api/v1/invoices")
      .set("Authorization", authHeader(users.customerA.token));
    assert.equal(customerList.status, 403);

    const ownerView = await api
      .get(`/api/v1/orders/${order._id}/invoice`)
      .set("Authorization", authHeader(users.customerA.token));
    assert.equal(ownerView.status, 200);
    assert.match(ownerView.headers["content-type"], /text\/html/u);
    assert.match(ownerView.text, new RegExp(invoice.invoiceNumber, "u"));

    const otherCustomer = await api
      .get(`/api/v1/orders/${order._id}/invoice.pdf`)
      .set("Authorization", authHeader(users.customerB.token));
    assert.equal(otherCustomer.status, 404);

    const adminList = await api
      .get("/api/v1/invoices?limit=10")
      .set("Authorization", authHeader(users.staff.token));
    assert.equal(adminList.status, 200);
    assert.ok(adminList.body.data.some((item) => item._id === String(invoice._id)));

    const adminPreview = await api
      .get(`/api/v1/invoices/${invoice._id}`)
      .set("Authorization", authHeader(users.staff.token));
    assert.equal(adminPreview.status, 200);
    assert.match(adminPreview.text, new RegExp(invoice.invoiceNumber, "u"));

    const pdf = await api
      .get(`/api/v1/invoices/${invoice._id}.pdf`)
      .set("Authorization", authHeader(users.staff.token));
    assert.equal(pdf.status, 200);
    assert.match(pdf.headers["content-type"], /application\/pdf/u);
    assert.equal(pdf.body.subarray(0, 5).toString(), "%PDF-");
  });

  it("emails a PDF attachment generated from the same invoice template", async () => {
    const order = await createOrder(users.customerA.user);
    const invoice = await ensureInvoiceForOrder(order._id);
    const originalFetch = globalThis.fetch;
    let emailPayload;
    globalThis.fetch = async (url, options) => {
      assert.equal(String(url), "https://api.brevo.com/v3/smtp/email");
      emailPayload = JSON.parse(options.body);
      return { ok: true, status: 201 };
    };

    try {
      const response = await api
        .post(`/api/v1/orders/${order._id}/invoice/email`)
        .set("Authorization", authHeader(users.staff.token));
      assert.equal(response.status, 200);
    } finally {
      globalThis.fetch = originalFetch;
    }

    const attachment = emailPayload.attachment[0];
    assert.equal(attachment.name, `${invoice.invoiceNumber}.pdf`);
    assert.equal(Buffer.from(attachment.content, "base64").subarray(0, 5).toString(), "%PDF-");
  });

  it("reports invoice email delivery failures instead of returning success", async () => {
    const order = await createOrder(users.customerA.user);
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: false, status: 401 });

    try {
      const response = await api
        .post(`/api/v1/orders/${order._id}/invoice/email`)
        .set("Authorization", authHeader(users.staff.token));
      assert.equal(response.status, 502);
      assert.equal(response.body.code, "INVOICE_EMAIL_DELIVERY_FAILED");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("creates a multipage A4 PDF for long invoices", async () => {
    const order = await createOrder(users.customerA.user, {
      items: Array.from({ length: 42 }, (_, index) => ({
        productId: users.customerA.user._id,
        name: `Premium garment ${index + 1}`,
        sku: `GARMENT-${index + 1}`,
        hsnCode: "620520",
        price: 1000,
        quantity: 1,
        discount: 0,
        tax: 180,
        total: 1180,
      })),
      subtotal: 42000,
      discount: 0,
      couponCode: "",
      taxBreakdown: {
        taxableAmount: 42000,
        cgst: 3780,
        sgst: 3780,
        igst: 0,
        total: 7560,
      },
      shippingCharges: 80,
      total: 49640,
    });
    const invoice = await ensureInvoiceForOrder(order._id);
    const pdf = await createInvoicePdf(invoice);
    const pageCount = (pdf.toString("latin1").match(/\/Type\s*\/Page\b/gu) ?? []).length;

    assert.ok(pageCount > 1, `Expected multiple PDF pages, received ${pageCount}`);
  });
});
