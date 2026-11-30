import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../lib/AppError.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { requireAuth, requireAdmin, requirePermission, optionalAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  enabledGateways,
  issueProviderRefund,
  markPayment,
  verifyProviderPayment,
  verifyPaypalWebhook,
  verifyWebhookSignature,
} from "../services/payment.js";
import { Payment, PaymentGateway } from "../models/commerce.js";
import { Order } from "../models/commerce.js";
import { logActivity } from "../lib/activity.js";
import { sendTemplatedMail } from "../lib/mailer.js";
import { encryptSecret } from "../lib/secrets.js";
import { deductStock } from "./order.routes.js";
export const paymentRouter = Router();
const admin = [requireAuth, requireAdmin];
function publicGateway(gateway) {
  const result = gateway.toObject ? gateway.toObject() : { ...gateway };
  for (const key of ["apiKey", "apiSecret", "webhookSecret", "webhookId"]) {
    const envConfigured =
      result.provider === "razorpay" &&
      ((key === "apiKey" && env.RAZORPAY_KEY_ID) ||
        (key === "apiSecret" && env.RAZORPAY_KEY_SECRET) ||
        (key === "webhookSecret" && env.RAZORPAY_WEBHOOK_SECRET));
    result[`${key}Configured`] = Boolean(result[key] || envConfigured);
    result[key] = "";
  }
  return result;
}
paymentRouter.get(
  "/gateways",
  ...admin,
  requirePermission("payments", "view"),
  async (req, res) => {
    ok(res, req, (await enabledGateways()).map(publicGateway));
  },
);
paymentRouter.patch(
  "/gateways/:provider",
  ...admin,
  requirePermission("payments", "update"),
  validate({
    body: z.object({
      enabled: z.boolean().optional(),
      mode: z.enum(["test", "live"]).optional(),
      apiKey: z.string().optional(),
      apiSecret: z.string().optional(),
      webhookSecret: z.string().optional(),
      webhookId: z.string().optional(),
      displayName: z.string().optional(),
      instructions: z.string().optional(),
      displayOrder: z.number().optional(),
    }),
  }),
  async (req, res) => {
    const updates = { ...req.body };
    for (const key of ["apiKey", "apiSecret", "webhookSecret", "webhookId"]) {
      if (key in updates) {
        if (updates[key]) {
          updates[key] = encryptSecret(updates[key]);
        } else {
          delete updates[key];
        }
      }
    }
    const gateway = await PaymentGateway.findOneAndUpdate(
      { provider: req.params.provider },
      { $set: updates },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    ok(res, req, publicGateway(gateway), "Payment gateway updated");
  },
);
paymentRouter.get(
  "/transactions",
  ...admin,
  requirePermission("payments", "view"),
  async (req, res) => {
    const query = req.query;
    const filter = {};
    if (query.status && query.status !== "all") {
      filter.status = query.status;
    }
    if (query.provider && query.provider !== "all") {
      filter.provider = query.provider;
    }
    if (query.from || query.to) {
      filter.createdAt = {
        ...(query.from ? { $gte: new Date(String(query.from)) } : {}),
        ...(query.to ? { $lte: new Date(String(query.to)) } : {}),
      };
    }
    const pagination = paginationFrom(req);
    const [items, total] = await Promise.all([
      Payment.find(filter)
        .populate("orderId", "orderNumber customer")
        .select("-raw")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Payment.countDocuments(filter),
    ]);
    okList(res, req, items, total, pagination);
  },
);
paymentRouter.post(
  "/verify",
  optionalAuth,
  validate({
    body: z
      .object({
        orderId: z.string().min(1).optional(),
        orderNumber: z.string().min(1).optional(),
        providerOrderId: z.string().min(1).optional(),
        provider: z.enum(["razorpay", "stripe", "paypal"]),
        providerPaymentId: z.string().default(""),
        signature: z.string().optional(),
        demo: z.boolean().default(false),
      })
      .refine((body) => body.orderId || body.providerOrderId, {
        message: "An order ID or provider order ID is required",
      }),
  }),
  async (req, res) => {
    const payment = req.body.providerOrderId
      ? await Payment.findOne({
          provider: req.body.provider,
          providerOrderId: req.body.providerOrderId,
        }).sort({ createdAt: -1 })
      : await Payment.findOne({
          orderId: req.body.orderId,
          provider: req.body.provider,
        }).sort({ createdAt: -1 });
    if (!payment || (req.body.orderId && String(payment.orderId) !== req.body.orderId)) {
      throw AppError.notFound("Payment not found");
    }
    const order = await Order.findById(payment.orderId);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    if (
      (req.body.orderNumber && order.orderNumber !== req.body.orderNumber) ||
      order.paymentMethod !== req.body.provider
    ) {
      throw AppError.notFound("Payment not found");
    }
    if (req.user && order.userId && String(order.userId) !== req.user.id) {
      throw AppError.notFound("Payment not found");
    }
    if (order.paymentStatus === "paid") {
      ok(
        res,
        req,
        {
          order: {
            _id: order._id,
            orderNumber: order.orderNumber,
            status: order.status,
            paymentStatus: order.paymentStatus,
            total: order.total,
          },
          paymentStatus: order.paymentStatus,
        },
        "Payment already verified",
      );
      return;
    }
    let verifiedPayment = { providerPaymentId: req.body.providerPaymentId, raw: {} };
    if (payment.mode === "demo") {
      if (env.NODE_ENV === "production" || !req.body.demo) {
        throw AppError.badRequest("Demo payment confirmation is disabled");
      }
    } else {
      if (req.body.demo) {
        throw AppError.badRequest("Demo confirmation is only available for demo payments");
      }
      verifiedPayment = await verifyProviderPayment({
        provider: req.body.provider,
        payment,
        order,
        providerPaymentId: req.body.providerPaymentId,
        signature: req.body.signature,
      });
    }
    await markPayment({
      orderId: String(order._id),
      provider: req.body.provider,
      providerPaymentId: verifiedPayment.providerPaymentId,
      amount: order.total,
      status: "captured",
      mode: payment.mode,
      raw: verifiedPayment.raw,
    });
    order.paymentStatus = "paid";
    order.timeline.push({
      status: "Order Confirmed",
      note: `Payment captured via ${req.body.provider}`,
    });
    if (order.status === "Order Placed") {
      order.status = "Order Confirmed";
    }
    await deductStock(order, req);
    await sendTemplatedMail(
      "payment_confirmation",
      order.customer.email,
      {
        name: order.customer.name,
        orderNumber: order.orderNumber,
        total: order.total,
      },
      order.orderNumber,
    );
    await order.save();
    ok(
      res,
      req,
      {
        order: {
          _id: order._id,
          orderNumber: order.orderNumber,
          status: order.status,
          paymentStatus: order.paymentStatus,
          total: order.total,
        },
        paymentStatus: order.paymentStatus,
      },
      "Payment verified",
    );
  },
);
paymentRouter.post("/webhook/:provider", async (req, res) => {
  const provider = String(req.params.provider);
  const raw = Buffer.isBuffer(req.body)
    ? req.body.toString("utf8")
    : JSON.stringify(req.body ?? {});
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    res.status(400).json({ success: false, message: "Malformed payload", code: "BAD_REQUEST" });
    return;
  }
  const gateway = (await enabledGateways()).find((item) => item.provider === provider);
  const signature = req.get("x-razorpay-signature") ?? req.get("stripe-signature") ?? null;
  const signatureValid =
    provider === "paypal"
      ? await verifyPaypalWebhook(
          payload,
          {
            authAlgo: req.get("paypal-auth-algo"),
            certUrl: req.get("paypal-cert-url"),
            transmissionId: req.get("paypal-transmission-id"),
            transmissionSig: req.get("paypal-transmission-sig"),
            transmissionTime: req.get("paypal-transmission-time"),
          },
          gateway,
        )
      : verifyWebhookSignature(
          provider,
          raw,
          signature,
          (provider === "razorpay" ? env.RAZORPAY_WEBHOOK_SECRET : "") ||
            gateway?.webhookSecret ||
            "",
        );
  if (!signatureValid) {
    res
      .status(400)
      .json({ success: false, message: "Invalid webhook signature", code: "INVALID_SIGNATURE" });
    return;
  }
  const providerOrderId =
    payload?.payload?.payment?.entity?.order_id ??
    payload?.data?.object?.id ??
    payload?.resource?.supplementary_data?.related_ids?.order_id ??
    payload?.order_id ??
    "";
  const eventType = String(payload?.event ?? payload?.type ?? "");
  const captured =
    (provider === "razorpay" && eventType === "payment.captured") ||
    (provider === "stripe" &&
      eventType === "checkout.session.completed" &&
      payload?.data?.object?.payment_status === "paid") ||
    (provider === "paypal" && eventType === "PAYMENT.CAPTURE.COMPLETED");
  const failed =
    (provider === "razorpay" && eventType === "payment.failed") ||
    (provider === "stripe" && eventType === "checkout.session.async_payment_failed") ||
    (provider === "paypal" && eventType === "PAYMENT.CAPTURE.DENIED");
  const payment = await Payment.findOne({ provider, providerOrderId }).sort({ createdAt: -1 });
  if (payment) {
    const order = await Order.findById(payment.orderId);
    if (order) {
      const resource =
        provider === "razorpay"
          ? payload?.payload?.payment?.entity
          : provider === "stripe"
            ? payload?.data?.object
            : payload?.resource;
      const amount =
        provider === "razorpay"
          ? Number(resource?.amount) / 100
          : provider === "stripe"
            ? Number(resource?.amount_total) / 100
            : Number(resource?.amount?.value);
      const currency = String(
        provider === "paypal" ? resource?.amount?.currency_code : (resource?.currency ?? ""),
      ).toUpperCase();
      if (
        (captured || failed) &&
        (Math.abs(amount - Number(payment.amount)) > 0.01 ||
          currency !== String(order.currency ?? "INR").toUpperCase())
      ) {
        res.status(400).json({
          success: false,
          message: "Payment amount or currency does not match the order",
          code: "PAYMENT_MISMATCH",
        });
        return;
      }
      if (captured && payment.status !== "captured" && order.paymentStatus !== "paid") {
        payment.status = "captured";
        payment.providerPaymentId = String(
          resource?.id ?? resource?.payment_intent ?? payment.providerPaymentId,
        );
        order.paymentStatus = "paid";
        order.status = "Order Confirmed";
        await deductStock(order, req);
      } else if (failed && payment.status === "pending") {
        payment.status = "failed";
        order.paymentStatus = "failed";
      }
      payment.raw = {
        ...payment.raw,
        lastWebhook: { eventType, receivedAt: new Date() },
      };
      await payment.save();
      await order.save();
    }
  }
  res.status(200).json({ received: true });
});
paymentRouter.post(
  "/refund",
  ...admin,
  requirePermission("payments", "update"),
  validate({
    body: z.object({
      orderId: z.string().min(1),
      amount: z.number().positive().optional(),
      reason: z.string().default("Refund requested"),
    }),
  }),
  async (req, res) => {
    const order = await Order.findById(req.body.orderId);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    const payment = await Payment.findOne({ orderId: order._id }).sort({ createdAt: -1 });
    if (
      !payment ||
      (payment.mode === "demo" && !["cod", "bank-transfer"].includes(payment.provider))
    ) {
      throw AppError.badRequest("A refundable payment transaction was not found");
    }
    const amount = req.body.amount ?? order.total;
    const refunded = payment.refunds
      .filter((item) => item.status === "processed")
      .reduce((sum, item) => sum + Number(item.amount), 0);
    if (amount > Number(payment.amount) - refunded + 0.001) {
      throw AppError.badRequest("Refund amount exceeds the remaining captured amount");
    }
    if (
      !["captured", "refunded"].includes(payment.status) &&
      !(["cod", "bank-transfer"].includes(payment.provider) && order.status === "Delivered")
    ) {
      throw AppError.conflict("Only captured or delivered cash orders can be refunded");
    }
    const providerRefund = await issueProviderRefund(payment, amount, req.body.reason);
    const refund = {
      amount,
      reason: req.body.reason,
      status: providerRefund.status,
      reference: providerRefund.reference,
      at: new Date(),
    };
    payment.refunds.push(refund);
    const totalRefunded = refunded + (providerRefund.status === "processed" ? Number(amount) : 0);
    if (totalRefunded >= Number(payment.amount) - 0.001) {
      payment.status = "refunded";
      order.paymentStatus = "refunded";
      order.status = "Refunded";
      order.timeline.push({ status: "Refunded", note: req.body.reason, by: req.user?.name });
    } else if (providerRefund.status === "processed") {
      order.paymentStatus = "partially-refunded";
      order.timeline.push({
        status: order.status,
        note: `Partial refund processed: ${req.body.reason}`,
        by: req.user?.name,
      });
    }
    await payment.save();
    await order.save();
    await sendTemplatedMail(
      "refund",
      order.customer.email,
      {
        name: order.customer.name,
        orderNumber: order.orderNumber,
        status: refund.status,
        total: amount,
      },
      order.orderNumber,
    );
    await logActivity(req, {
      action: "refund",
      module: "payments",
      entityId: String(order._id),
      details: { amount },
    });
    ok(res, req, { refund, order }, "Refund recorded");
  },
);
