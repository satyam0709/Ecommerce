import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/AppError.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { csvResponse } from "../lib/export.js";
import { createTextPdf } from "../lib/pdf.js";
import { logActivity } from "../lib/activity.js";
import { sendTemplatedMail, sendMail } from "../lib/mailer.js";
import { generateOrderNumber, roundMoney } from "../lib/utils.js";
import {
  requireAuth,
  requireAdmin,
  requirePermission,
  optionalAuth,
  hasPermission,
} from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { adjustStock } from "../services/inventory.js";
import { resolveLines, computeTotals } from "../services/cart.js";
import { assertGatewayEnabled, createProviderPayment, markPayment } from "../services/payment.js";
import { ORDER_STATUSES, Cart, Coupon, Order, Payment } from "../models/commerce.js";
import { Product } from "../models/catalog.js";
import { Setting } from "../models/system.js";
export const orderRouter = Router();
const admin = [requireAuth, requireAdmin];
export function invoiceLines(order, site = {}) {
  const storeName = String(site.name ?? "Store").toUpperCase();
  const currencySymbol = String(site.currencySymbol ?? "");
  const amount = (value) => `${currencySymbol}${roundMoney(value).toFixed(2)}`;
  const date = new Date(order.createdAt);
  const dateText =
    site.dateFormat === "MM/DD/YYYY"
      ? `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}/${date.getFullYear()}`
      : `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  return [
    `${storeName} - INVOICE`,
    `Invoice: ${order.invoiceNumber || order.orderNumber}`,
    `Order: ${order.orderNumber}`,
    `Date: ${dateText}`,
    "",
    `Bill to: ${order.customer.name}`,
    `${order.shippingAddress.line1}, ${order.shippingAddress.city}`,
    `${order.shippingAddress.state} - ${order.shippingAddress.postalCode}`,
    "",
    "ITEM                                QTY     AMOUNT",
    ...order.items.map(
      (item) =>
        `${item.name.slice(0, 34).padEnd(36)}${String(item.quantity).padEnd(8)}${amount(item.total)}`,
    ),
    "",
    `Subtotal: ${amount(order.subtotal)}`,
    `Discount: -${amount(order.discount)}`,
    `Shipping: ${amount(order.shippingCharges)}`,
    `CGST: ${amount(order.taxBreakdown.cgst)}  SGST: ${amount(order.taxBreakdown.sgst)}  IGST: ${amount(order.taxBreakdown.igst)}`,
    `TOTAL: ${amount(order.total)} ${order.currency}`,
    `Payment: ${order.paymentStatus} via ${order.paymentMethod}`,
  ];
}
const addressSchema = z.object({
  fullName: z.string().min(2),
  email: z.email().optional(),
  phone: z.string().min(8),
  line1: z.string().min(3),
  line2: z.string().default(""),
  city: z.string().min(1),
  state: z.string().min(1),
  postalCode: z.string().min(3),
  country: z.string().default("India"),
});
async function cartForCheckout(req) {
  const cart = await Cart.findOne(
    req.user
      ? { userId: req.user.id }
      : {
          userId: null,
          sessionId: String(req.body.sessionId ?? req.get("x-session-id") ?? "anonymous"),
        },
  );
  if (!cart || cart.items.length === 0) {
    throw AppError.badRequest("Your cart is empty");
  }
  return cart;
}
export async function deductStock(order, req) {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: false },
    { $set: { stockDeducted: true } },
    { returnDocument: "after" },
  );
  if (!claimed) {
    return;
  }
  const changedItems = [];
  try {
    for (const item of order.items) {
      await adjustStock({
        productId: item.productId,
        variantSku: item.variantSku,
        quantity: -item.quantity,
        type: "order",
        reason: `Order ${order.orderNumber}`,
        reference: order.orderNumber,
        req,
      });
      await Product.findByIdAndUpdate(item.productId, { $inc: { soldCount: item.quantity } });
      changedItems.push(item);
    }
  } catch (error) {
    for (const item of changedItems.reverse()) {
      await adjustStock({
        productId: item.productId,
        variantSku: item.variantSku,
        quantity: item.quantity,
        type: "adjustment",
        reason: `Rollback order ${order.orderNumber}`,
        reference: order.orderNumber,
        req,
      });
      await Product.findByIdAndUpdate(item.productId, { $inc: { soldCount: -item.quantity } });
    }
    await Order.updateOne({ _id: order._id }, { $set: { stockDeducted: false } });
    throw error;
  }
  order.stockDeducted = true;
  await order.save();
}
export async function restoreStock(order, req, type = "cancel") {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: true },
    { $set: { stockDeducted: false } },
    { returnDocument: "after" },
  );
  if (!claimed) {
    return;
  }
  const changedItems = [];
  try {
    for (const item of order.items) {
      await adjustStock({
        productId: item.productId,
        variantSku: item.variantSku,
        quantity: item.quantity,
        type,
        reason: `Order ${order.orderNumber} ${type}`,
        reference: order.orderNumber,
        req,
      });
      changedItems.push(item);
    }
  } catch (error) {
    for (const item of changedItems.reverse()) {
      await adjustStock({
        productId: item.productId,
        variantSku: item.variantSku,
        quantity: -item.quantity,
        type: "adjustment",
        reason: `Rollback ${type} ${order.orderNumber}`,
        reference: order.orderNumber,
        req,
      });
    }
    await Order.updateOne({ _id: order._id }, { $set: { stockDeducted: true } });
    throw error;
  }
  order.stockDeducted = false;
  await order.save();
}
orderRouter.post(
  "/checkout",
  optionalAuth,
  validate({
    body: z.object({
      shippingAddress: addressSchema,
      billingAddress: addressSchema.optional(),
      shippingMethodId: z.string().optional(),
      paymentMethod: z
        .enum(["razorpay", "stripe", "paypal", "cod", "bank-transfer"])
        .default("cod"),
      code: z.string().optional(),
      sessionId: z.string().optional(),
      saveAddress: z.boolean().default(false),
      notes: z.string().default(""),
    }),
  }),
  async (req, res) => {
    const cart = await cartForCheckout(req);
    const lines = await resolveLines(
      cart.items.map((item) => ({
        productId: String(item.productId),
        variantSku: item.variantSku,
        quantity: item.quantity,
      })),
    );
    const unavailable = lines.find((line) => !line.available);
    if (unavailable) {
      throw AppError.badRequest(
        `${unavailable.name} is out of stock. Update your cart and try again.`,
      );
    }
    await assertGatewayEnabled(req.body.paymentMethod);
    const totals = await computeTotals({
      lines,
      shippingMethodId: req.body.shippingMethodId ?? null,
      shippingPostalCode: req.body.shippingAddress.postalCode,
      shippingState: req.body.shippingAddress.state,
      code: req.body.code ?? cart.couponCode ?? undefined,
      userId: req.user?.id ?? null,
      orderCount: req.user ? await Order.countDocuments({ userId: req.user.id }) : 1,
    });
    const customerEmail =
      req.user?.email ??
      req.body.shippingAddress.email ??
      req.body.shippingAddress.fullName.toLowerCase().replace(/\s+/g, ".") + "@guest.local";
    const orderNumber = generateOrderNumber();
    const order = await Order.create({
      orderNumber,
      invoiceNumber: `INV-${orderNumber}`,
      userId: req.user?.id ?? null,
      customer: {
        name: req.body.shippingAddress.fullName,
        email: customerEmail,
        mobile: req.body.shippingAddress.phone,
      },
      items: lines.map((line) => ({
        productId: line.productId,
        name: line.name,
        image: line.image,
        sku: line.sku,
        variantSku: line.variantSku,
        size: line.size,
        color: line.color,
        price: line.unitPrice,
        quantity: line.quantity,
        tax: roundMoney((line.lineTotal * totals.tax.total) / Math.max(totals.subtotal, 1)),
        hsnCode: line.hsnCode,
        total: line.lineTotal,
      })),
      shippingAddress: req.body.shippingAddress,
      billingAddress: req.body.billingAddress ?? req.body.shippingAddress,
      shippingMethodId: req.body.shippingMethodId ?? null,
      shippingCharges: totals.shippingCharges,
      subtotal: totals.subtotal,
      discount: totals.discount,
      couponCode: totals.couponCode,
      couponId: totals.couponId,
      taxBreakdown: totals.tax,
      total: totals.total,
      paymentMethod: req.body.paymentMethod,
      paymentStatus: ["cod", "bank-transfer"].includes(req.body.paymentMethod)
        ? "pending"
        : "pending",
      status: "Order Placed",
      timeline: [{ status: "Order Placed", note: req.body.notes || "Order placed by customer" }],
      internalNotes: req.body.notes ? [req.body.notes] : [],
    });
    const provider = await createProviderPayment({
      provider: req.body.paymentMethod,
      amount: totals.total,
      currency: "INR",
      orderNumber,
      customerEmail: order.customer.email,
      customerName: order.customer.name,
    });
    await markPayment({
      orderId: String(order._id),
      provider: req.body.paymentMethod,
      providerOrderId: provider.providerOrderId,
      amount: totals.total,
      status: "pending",
      mode: provider.mode,
      raw: provider.raw,
    });
    if (["cod", "bank-transfer"].includes(req.body.paymentMethod)) {
      await deductStock(order, req);
    }
    if (totals.couponId) {
      await Coupon.findByIdAndUpdate(totals.couponId, { $inc: { usedCount: 1 } });
    }
    if (req.user && req.body.saveAddress) {
      const { User } = await import("../models/identity.js");
      await User.findByIdAndUpdate(req.user.id, {
        $push: { addresses: { ...req.body.shippingAddress, label: "Shipping", isDefault: false } },
      });
    }
    cart.items = [];
    cart.couponCode = "";
    await cart.save();
    await sendTemplatedMail(
      "order_confirmation",
      order.customer.email,
      {
        name: order.customer.name,
        orderNumber,
        total: totals.total,
      },
      orderNumber,
    );
    const site = await Setting.findOne({ key: "site" }).lean();
    const siteValue = site?.value ?? {};
    if (siteValue.adminEmail) {
      await sendMail({
        to: String(siteValue.adminEmail),
        subject: `New order ${orderNumber}`,
        body: `A new order worth ${totals.total} was placed by ${order.customer.name}.`,
        type: "new_order_admin",
        relatedTo: orderNumber,
      });
    }
    ok(
      res,
      req,
      {
        payment: {
          provider: req.body.paymentMethod,
          providerOrderId: provider.providerOrderId,
          checkoutUrl: provider.checkoutUrl,
          publicKey: provider.publicKey,
          mode: provider.mode,
          amount: totals.total,
          currency: "INR",
        },
        order: req.user
          ? order
          : {
              _id: order._id,
              orderNumber: order.orderNumber,
              status: order.status,
              paymentStatus: order.paymentStatus,
              total: order.total,
              currency: order.currency,
              createdAt: order.createdAt,
            },
      },
      "Order placed successfully",
      201,
    );
  },
);
orderRouter.get("/", requireAuth, async (req, res) => {
  const query = req.query;
  if (query.all === "true" && !hasPermission(req.user, "orders", "view")) {
    throw AppError.forbidden("Missing orders:view permission");
  }
  if (query.export === "csv" && !hasPermission(req.user, "orders", "export")) {
    throw AppError.forbidden("Missing orders:export permission");
  }
  const filter = query.all === "true" ? {} : { userId: req.user?.id };
  if (query.status && query.status !== "all") {
    filter.status = query.status;
  }
  if (query.paymentStatus && query.paymentStatus !== "all") {
    filter.paymentStatus = query.paymentStatus;
  }
  if (query.customer) {
    filter["customer.email"] = { $regex: String(query.customer), $options: "i" };
  }
  if (query.from || query.to) {
    filter.createdAt = {
      ...(query.from ? { $gte: new Date(String(query.from)) } : {}),
      ...(query.to ? { $lte: new Date(String(query.to)) } : {}),
    };
  }
  const pagination = paginationFrom(req);
  const [items, total] = await Promise.all([
    Order.find(filter).sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).lean(),
    Order.countDocuments(filter),
  ]);
  if (query.export === "csv") {
    csvResponse(
      res,
      items.map((item) => ({
        order: item.orderNumber,
        date: item.createdAt,
        customer: item.customer.name,
        email: item.customer.email,
        status: item.status,
        payment: item.paymentStatus,
        total: item.total,
      })),
      "orders",
    );
    return;
  }
  okList(res, req, items, total, pagination);
});
function buildOrderAccessQuery(req) {
  const canViewAll =
    req.user?.role === "superadmin" ||
    (Array.isArray(req.user?.permissions) && req.user.permissions.includes("orders:view"));
  return canViewAll ? { _id: req.params.id } : { _id: req.params.id, userId: req.user?.id };
}

orderRouter.get("/:id", requireAuth, async (req, res) => {
  const order = await Order.findOne(buildOrderAccessQuery(req)).lean();
  if (!order) {
    throw AppError.notFound("Order not found");
  }
  const payments = await Payment.find({ orderId: order._id }).lean();
  ok(res, req, { ...order, payments });
});
orderRouter.get("/:id/invoice.pdf", requireAuth, async (req, res) => {
  const order = await Order.findOne(buildOrderAccessQuery(req)).lean();
  if (!order) {
    throw AppError.notFound("Order not found");
  }
  const site = await Setting.findOne({ key: "site" }).lean();
  res.status(200);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${order.invoiceNumber || order.orderNumber}.pdf"`,
  );
  res.send(createTextPdf(invoiceLines(order, site?.value ?? {})));
});
orderRouter.post(
  "/:id/invoice/email",
  ...admin,
  requirePermission("orders", "update"),
  async (req, res) => {
    const order = await Order.findById(req.params.id).lean();
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    const site = await Setting.findOne({ key: "site" }).lean();
    const pdf = createTextPdf(invoiceLines(order, site?.value ?? {}));
    const filename = `${order.invoiceNumber || order.orderNumber}.pdf`;
    await sendMail({
      to: order.customer.email,
      subject: `Invoice for order ${order.orderNumber}`,
      body: `Hello ${order.customer.name}, your invoice for order ${order.orderNumber} is attached.`,
      type: "invoice",
      relatedTo: String(order._id),
      attachments: [{ filename, content: pdf.toString("base64"), contentType: "application/pdf" }],
    });
    await logActivity(req, {
      action: "invoice-email",
      module: "orders",
      entityId: String(order._id),
    });
    ok(res, req, { sent: true }, "Invoice emailed");
  },
);
orderRouter.patch(
  "/:id/status",
  ...admin,
  requirePermission("orders", "update"),
  validate({
    body: z.object({ status: z.enum(ORDER_STATUSES), note: z.string().default("") }),
  }),
  async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    order.status = req.body.status;
    order.timeline.push({ status: req.body.status, note: req.body.note, by: req.user?.name });
    if (req.body.status === "Delivered") {
      order.deliveredAt = new Date();
    }
    if (req.body.status === "Cancelled" && order.stockDeducted) {
      await restoreStock(order, req, "cancel");
    }
    await order.save();
    await sendTemplatedMail(
      "order_status",
      order.customer.email,
      {
        name: order.customer.name,
        orderNumber: order.orderNumber,
        status: req.body.status,
      },
      order.orderNumber,
    );
    await logActivity(req, {
      action: "order-status",
      module: "orders",
      entityId: String(order._id),
      details: { status: req.body.status },
    });
    ok(res, req, order, "Order status updated");
  },
);
orderRouter.patch(
  "/:id/notes",
  ...admin,
  requirePermission("orders", "update"),
  validate({ body: z.object({ note: z.string().min(1) }) }),
  async (req, res) => {
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { $push: { internalNotes: req.body.note } },
      { returnDocument: "after" },
    );
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    ok(res, req, order.internalNotes, "Note added");
  },
);
orderRouter.post(
  "/:id/cancel",
  requireAuth,
  validate({ body: z.object({ reason: z.string().default("Cancelled by customer") }) }),
  async (req, res) => {
    const order = await Order.findOne({ _id: req.params.id, userId: req.user?.id });
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    if (["Shipped", "Delivered", "Cancelled", "Refunded"].includes(order.status)) {
      throw AppError.badRequest("This order can no longer be cancelled");
    }
    order.status = "Cancelled";
    order.timeline.push({ status: "Cancelled", note: req.body.reason, by: req.user?.name });
    await restoreStock(order, req, "cancel");
    await order.save();
    await sendTemplatedMail(
      "cancellation",
      order.customer.email,
      {
        name: order.customer.name,
        orderNumber: order.orderNumber,
      },
      order.orderNumber,
    );
    ok(res, req, order, "Order cancelled");
  },
);
