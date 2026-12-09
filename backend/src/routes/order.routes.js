import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/AppError.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { csvResponse } from "../lib/export.js";
import { createTextPdf } from "../lib/pdf.js";
import { logActivity } from "../lib/activity.js";
import { emitOrderStatus, emitToPermission, emitToUser } from "../lib/realtime.js";
import { sendTemplatedMail, sendMail } from "../lib/mailer.js";
import { roundMoney } from "../lib/utils.js";
import { requireAuth, requireAdmin, requirePermission, hasPermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { changeOrderSalesCount, changeOrderStock } from "../services/inventory.js";
import { ORDER_STATUSES, Order, Payment } from "../models/commerce.js";
import { Setting } from "../models/system.js";
import { createCheckoutOrder } from "../services/checkout.js";
import { assertOrderTransition } from "../services/order-lifecycle.js";
import { inTransaction } from "../services/transaction.js";
import { releaseCouponRedemption } from "../services/coupon-redemption.js";
import { cancelOrder } from "../services/order-cancellation.js";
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
    ...order.items.flatMap((item) => [
      `${item.name.slice(0, 34).padEnd(36)}${String(item.quantity).padEnd(8)}${amount(item.total)}`,
      `  HSN: ${item.hsnCode || "N/A"}  Tax: ${amount(item.tax)}`,
    ]),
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
export async function deductStock(order, req) {
  return inTransaction(async (session) => {
    const current = await Order.findById(order._id).session(session);
    if (!current) {
      throw AppError.notFound("Order not found");
    }
    if (
      current.stockReserved &&
      current.stockReservationExpiresAt &&
      current.stockReservationExpiresAt <= new Date()
    ) {
      throw AppError.conflict("The stock reservation has expired");
    }
    if (!current.stockDeducted) {
      await changeOrderStock(current, -1, "order", req, session);
      current.stockDeducted = true;
    }
    if (!current.soldCountApplied) {
      await changeOrderSalesCount(current, 1, session);
      current.soldCountApplied = true;
    }
    current.stockReserved = false;
    current.stockReservationExpiresAt = null;
    await current.save({ session });
    return current;
  });
}
export async function restoreStock(order, req, type = "cancel") {
  return inTransaction(async (session) => {
    const current = await Order.findById(order._id).session(session);
    if (!current) {
      throw AppError.notFound("Order not found");
    }
    if (current.stockDeducted) {
      await changeOrderStock(current, 1, type, req, session);
      if (current.soldCountApplied) {
        await changeOrderSalesCount(current, -1, session);
      }
      await releaseCouponRedemption(current._id, session);
      current.stockDeducted = false;
      current.stockReserved = false;
      current.stockReservationExpiresAt = null;
      current.soldCountApplied = false;
    }
    return current.save({ session });
  });
}
orderRouter.post(
  "/checkout",
  requireAuth,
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
    const checkout = await createCheckoutOrder(req);
    await sendTemplatedMail(
      "order_confirmation",
      checkout.order.customer?.email ?? checkout.customerEmail,
      {
        name: checkout.order.customer?.name ?? req.body.shippingAddress.fullName,
        orderNumber: checkout.order.orderNumber,
        total: checkout.payment.amount,
      },
      checkout.order.orderNumber,
    );
    if (checkout.adminEmail) {
      await sendMail({
        to: String(checkout.adminEmail),
        subject: `New order ${checkout.order.orderNumber}`,
        body: `A new order worth ${checkout.payment.amount} was placed by ${req.body.shippingAddress.fullName}.`,
        type: "new_order_admin",
        relatedTo: checkout.order.orderNumber,
      });
    }
    const placedPayload = {
      orderId: String(checkout.order._id),
      orderNumber: checkout.order.orderNumber,
      total: checkout.order.total,
      status: checkout.order.status,
      paymentStatus: checkout.order.paymentStatus,
      paymentMethod: checkout.order.paymentMethod,
      createdAt: checkout.order.createdAt,
    };
    emitToPermission("orders:view", "order:placed", placedPayload);
    emitToUser(String(req.user.id), "order:placed", placedPayload);
    emitToUser(String(req.user.id), "cart:updated", { itemCount: 0, total: 0 });
    ok(
      res,
      req,
      {
        order: checkout.order,
        payment: checkout.payment,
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
orderRouter.get("/guest/:orderNumber", requireAuth, (_req, _res) => {
  throw AppError.forbidden("Guest order lookup is disabled. Sign in to view your orders.");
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
    body: z.object({
      status: z.enum(ORDER_STATUSES),
      note: z.string().trim().max(500).default(""),
      location: z.string().trim().max(200).default(""),
      courierName: z.string().trim().max(100).optional(),
      trackingNumber: z.string().trim().max(120).optional(),
      trackingUrl: z
        .string()
        .trim()
        .max(2048)
        .optional()
        .refine((value) => {
          if (value === undefined) return true;
          if (!value) return true;
          try {
            return new URL(value).protocol === "https:";
          } catch {
            return false;
          }
        }, "Tracking URL must use HTTPS"),
    }),
  }),
  async (req, res) => {
    let order;
    let statusChanged = req.body.status === "Cancelled";
    let orderChanged = statusChanged;
    let trackingChanged = false;
    if (req.body.status === "Cancelled") {
      ({ order } = await cancelOrder({
        orderId: req.params.id,
        reason: req.body.note || "Cancelled by administrator",
        req,
      }));
    } else {
      order = await inTransaction(async (session) => {
        const current = await Order.findById(req.params.id).session(session);
        if (!current) {
          throw AppError.notFound("Order not found");
        }
        if (req.body.status === "Refunded") {
          throw AppError.conflict("Use the refund workflow to mark an order refunded");
        }
        assertOrderTransition(current.status, req.body.status);
        statusChanged = current.status !== req.body.status;
        const trackingFields = ["courierName", "trackingNumber", "trackingUrl"];
        trackingChanged = trackingFields.some(
          (field) =>
            req.body[field] !== undefined && String(current[field] ?? "") !== req.body[field],
        );
        if (statusChanged) {
          current.status = req.body.status;
        }
        for (const field of trackingFields) {
          if (req.body[field] !== undefined) {
            current[field] = req.body[field];
          }
        }
        if (!statusChanged && !trackingChanged && !req.body.note && !req.body.location) {
          return current;
        }
        orderChanged = true;
        const at = new Date();
        current.timeline.push({
          status: current.status,
          note: req.body.note,
          location: req.body.location,
          at,
          by: req.user?.name,
        });
        if (statusChanged && req.body.status === "Delivered") {
          current.deliveredAt = at;
        }
        await current.save({ session });
        return current;
      });
    }
    if (orderChanged) {
      if (statusChanged) {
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
      }
      await logActivity(req, {
        action: "order-status",
        module: "orders",
        entityId: String(order._id),
        details: { status: order.status, trackingUpdated: trackingChanged },
      });
      emitOrderStatus(order);
    }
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
    const { order } = await cancelOrder({
      orderId: req.params.id,
      userId: req.user?.id,
      reason: req.body.reason,
      req,
    });
    await sendTemplatedMail(
      "cancellation",
      order.customer.email,
      {
        name: order.customer.name,
        orderNumber: order.orderNumber,
      },
      order.orderNumber,
    );
    emitOrderStatus(order);
    ok(res, req, order, "Order cancelled");
  },
);
