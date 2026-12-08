import { Router } from "express";
import { createHash } from "node:crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../lib/AppError.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  enabledGateways,
  issueProviderRefund,
  verifyProviderPayment,
  verifyPaypalWebhook,
  verifyWebhookSignature,
} from "../services/payment.js";
import { Payment, PaymentGateway, PaymentWebhookEvent } from "../models/commerce.js";
import { Order } from "../models/commerce.js";
import { logActivity } from "../lib/activity.js";
import { emitOrderStatus } from "../lib/realtime.js";
import { sendTemplatedMail } from "../lib/mailer.js";
import { encryptSecret } from "../lib/secrets.js";
import {
  capturePayment,
  capturePaymentInTransaction,
  emitPaymentRealtimeEvent,
  failPaymentInTransaction,
  reconcileLatePaymentCapture,
  reconcileProviderRefundInTransaction,
} from "../services/payment-state.js";
import { inTransaction } from "../services/transaction.js";
import { assertOrderTransition } from "../services/order-lifecycle.js";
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
  requireAuth,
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
    if (!order.userId || String(order.userId) !== req.user.id) {
      throw AppError.notFound("Payment not found");
    }
    const expiredReservation =
      order.stockReserved &&
      order.stockReservationExpiresAt &&
      order.stockReservationExpiresAt <= new Date();
    const isLateCapture =
      expiredReservation || (payment.status === "failed" && order.status === "Cancelled");
    if (order.paymentStatus === "paid" && !isLateCapture) {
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
    if (!isLateCapture && (payment.status !== "pending" || order.paymentStatus !== "pending")) {
      throw AppError.conflict("This payment is no longer pending");
    }
    let verifiedPayment = { providerPaymentId: req.body.providerPaymentId, raw: {} };
    if (payment.mode === "demo") {
      if (env.NODE_ENV === "production" || !req.body.demo) {
        throw AppError.badRequest("Demo payment confirmation is disabled");
      }
      if (isLateCapture) {
        throw AppError.conflict("Expired demo payments cannot be captured");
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
    if (isLateCapture) {
      const reconciled = await reconcileLatePaymentCapture({
        paymentId: payment._id,
        providerPaymentId: verifiedPayment.providerPaymentId,
        raw: verifiedPayment.raw,
        req,
      });
      emitOrderStatus(reconciled.order);
      if (reconciled.refund?.status === "processed") {
        await sendTemplatedMail(
          "refund",
          reconciled.order.customer.email,
          {
            name: reconciled.order.customer.name,
            orderNumber: reconciled.order.orderNumber,
            status: "processed",
            total: reconciled.refund.amount,
          },
          reconciled.order.orderNumber,
        );
      }
      ok(
        res,
        req,
        {
          order: {
            _id: reconciled.order._id,
            orderNumber: reconciled.order.orderNumber,
            status: reconciled.order.status,
            paymentStatus: reconciled.order.paymentStatus,
            total: reconciled.order.total,
          },
          paymentStatus: reconciled.order.paymentStatus,
          refundStatus: reconciled.refund?.status ?? "processed",
        },
        "Late payment reconciled",
      );
      return;
    }
    const captured = await capturePayment({
      paymentId: payment._id,
      providerPaymentId: verifiedPayment.providerPaymentId,
      raw: verifiedPayment.raw,
      req,
    });
    await sendTemplatedMail(
      "payment_confirmation",
      captured.order.customer.email,
      {
        name: captured.order.customer.name,
        orderNumber: captured.order.orderNumber,
        total: captured.order.total,
      },
      captured.order.orderNumber,
    );
    ok(
      res,
      req,
      {
        order: {
          _id: captured.order._id,
          orderNumber: captured.order.orderNumber,
          status: captured.order.status,
          paymentStatus: captured.order.paymentStatus,
          total: captured.order.total,
        },
        paymentStatus: captured.order.paymentStatus,
      },
      "Payment verified",
    );
  },
);
paymentRouter.post("/webhook/:provider", async (req, res) => {
  const provider = String(req.params.provider);
  if (!["razorpay", "stripe", "paypal"].includes(provider)) {
    res.status(404).json({ success: false, message: "Webhook provider not found" });
    return;
  }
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
  const eventType = String(payload?.event ?? payload?.type ?? "");
  const razorpayRefund =
    provider === "razorpay" &&
    ["refund.created", "refund.processed", "refund.failed"].includes(eventType);
  const stripeRefund = provider === "stripe" && eventType === "refund.updated";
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
  if (!razorpayRefund && !stripeRefund && !captured && !failed) {
    res.status(200).json({ received: true });
    return;
  }
  const eventId = String(payload?.id ?? "");
  if (!eventId) {
    res.status(400).json({
      success: false,
      message: "A provider event ID is required",
      code: "WEBHOOK_EVENT_ID_REQUIRED",
    });
    return;
  }
  if (razorpayRefund || stripeRefund) {
    const refundEntity = razorpayRefund ? payload?.payload?.refund?.entity : payload?.data?.object;
    const rawStatus = String(refundEntity?.status ?? "").toLowerCase();
    const refundStatus =
      eventType.endsWith(".processed") || rawStatus === "processed" || rawStatus === "succeeded"
        ? "processed"
        : eventType.endsWith(".failed") || rawStatus === "failed"
          ? "failed"
          : "pending";
    const providerPaymentId = String(
      razorpayRefund ? (refundEntity?.payment_id ?? "") : (refundEntity?.payment_intent ?? ""),
    );
    const providerRefundId = String(refundEntity?.id ?? "");
    const refundAmount = Number(refundEntity?.amount) / 100;
    if (!providerPaymentId || !providerRefundId || !Number.isFinite(refundAmount)) {
      res.status(400).json({
        success: false,
        message: "Refund webhook is missing required payment details",
        code: "REFUND_WEBHOOK_INVALID",
      });
      return;
    }
    let refundResult;
    try {
      await inTransaction(async (session) => {
        const result = await reconcileProviderRefundInTransaction({
          provider,
          providerPaymentId,
          providerRefundId,
          amount: refundAmount,
          currency: String(refundEntity?.currency ?? "").toUpperCase(),
          status: refundStatus,
          session,
        });
        refundResult = result;
        const [event] = await PaymentWebhookEvent.create(
          [{ provider, eventId, paymentId: result.payment._id }],
          { session },
        );
        if (result.duplicate) {
          event.status = "ignored";
          await event.save({ session });
        }
      });
    } catch (error) {
      if (error?.code === 11000) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }
      throw error;
    }
    if (refundResult && !refundResult.duplicate) {
      emitOrderStatus(refundResult.order);
    }
    res.status(200).json({ received: true });
    return;
  }
  const providerOrderId =
    payload?.payload?.payment?.entity?.order_id ??
    payload?.data?.object?.id ??
    payload?.resource?.supplementary_data?.related_ids?.order_id ??
    payload?.order_id ??
    "";
  if (!providerOrderId) {
    res.status(400).json({
      success: false,
      message: "A provider order ID is required",
      code: "WEBHOOK_ORDER_ID_REQUIRED",
    });
    return;
  }
  const payment = await Payment.findOne({ provider, providerOrderId }).sort({ createdAt: -1 });
  if (!payment) {
    res.status(503).json({
      success: false,
      message: "Payment order is not ready to process this event",
      code: "PAYMENT_NOT_READY",
    });
    return;
  }
  const resource =
    provider === "razorpay"
      ? payload?.payload?.payment?.entity
      : provider === "stripe"
        ? payload?.data?.object
        : payload?.resource;
  const rawAmount =
    provider === "razorpay"
      ? Number(resource?.amount) / 100
      : provider === "stripe"
        ? Number(resource?.amount_total) / 100
        : Number(resource?.amount?.value);
  const currency = String(
    provider === "paypal" ? resource?.amount?.currency_code : (resource?.currency ?? ""),
  ).toUpperCase();
  const order = await Order.findById(payment.orderId).lean();
  if (!order) {
    res.status(503).json({
      success: false,
      message: "Payment order is not ready to process this event",
      code: "PAYMENT_NOT_READY",
    });
    return;
  }
  if (
    captured &&
    (!Number.isFinite(rawAmount) ||
      Math.abs(rawAmount - Number(payment.amount)) > 0.01 ||
      currency !== String(order.currency ?? "INR").toUpperCase())
  ) {
    res.status(400).json({
      success: false,
      message: "Payment amount or currency does not match the order",
      code: "PAYMENT_MISMATCH",
    });
    return;
  }
  if (
    failed &&
    Number.isFinite(rawAmount) &&
    (Math.abs(rawAmount - Number(payment.amount)) > 0.01 ||
      (currency && currency !== String(order.currency ?? "INR").toUpperCase()))
  ) {
    res.status(400).json({
      success: false,
      message: "Payment amount or currency does not match the order",
      code: "PAYMENT_MISMATCH",
    });
    return;
  }
  const isLateCapture =
    captured &&
    ((order.stockReserved &&
      order.stockReservationExpiresAt &&
      order.stockReservationExpiresAt <= new Date()) ||
      (payment.status === "failed" && order.status === "Cancelled"));
  if (isLateCapture) {
    try {
      const reconciled = await reconcileLatePaymentCapture({
        paymentId: payment._id,
        providerPaymentId: String(
          resource?.id ?? resource?.payment_intent ?? payment.providerPaymentId,
        ),
        raw: { lastWebhook: { eventType, receivedAt: new Date() } },
        req,
      });
      emitOrderStatus(reconciled.order);
      await inTransaction(async (session) => {
        await PaymentWebhookEvent.create([{ provider, eventId, paymentId: payment._id }], {
          session,
        });
      });
    } catch (error) {
      if (error?.code === 11000) {
        res.status(200).json({ received: true, duplicate: true });
        return;
      }
      throw error;
    }
    res.status(200).json({ received: true, lateCapture: true });
    return;
  }
  let webhookResult = null;
  try {
    await inTransaction(async (session) => {
      const [event] = await PaymentWebhookEvent.create(
        [{ provider, eventId, paymentId: payment._id }],
        { session },
      );
      const result = captured
        ? await capturePaymentInTransaction({
            paymentId: payment._id,
            providerPaymentId: String(
              resource?.id ?? resource?.payment_intent ?? payment.providerPaymentId,
            ),
            raw: { lastWebhook: { eventType, receivedAt: new Date() } },
            req,
            session,
          })
        : await failPaymentInTransaction({
            paymentId: payment._id,
            reason: `Provider reported ${eventType}`,
            req,
            session,
          });
      if (result.alreadyPaid || result.ignored) {
        event.status = "ignored";
        await event.save({ session });
      } else {
        webhookResult = result;
      }
    });
    if (webhookResult) {
      emitPaymentRealtimeEvent({
        order: webhookResult.order,
        payment: webhookResult.payment,
        status: captured ? "captured" : "failed",
        reason: captured ? undefined : `Provider reported ${eventType}`,
      });
    }
  } catch (error) {
    if (error?.code === 11000) {
      res.status(200).json({ received: true, duplicate: true });
      return;
    }
    throw error;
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
      idempotencyKey: z.string().min(8).max(100).optional(),
    }),
  }),
  async (req, res) => {
    const prepared = await inTransaction(async (session) => {
      const order = await Order.findById(req.body.orderId).session(session);
      if (!order) {
        throw AppError.notFound("Order not found");
      }
      const payment = await Payment.findOne({ orderId: order._id })
        .sort({ createdAt: -1 })
        .session(session);
      if (
        !payment ||
        (payment.mode === "demo" && !["cod", "bank-transfer"].includes(payment.provider))
      ) {
        throw AppError.badRequest("A refundable payment transaction was not found");
      }
      const amount = req.body.amount ?? Number(order.total);
      const idempotencyKey =
        req.body.idempotencyKey ??
        `admin-${createHash("sha256")
          .update(`${String(order._id)}:${amount}:${req.body.reason}`)
          .digest("hex")}`;
      const existing = payment.refunds.find((entry) => entry.idempotencyKey === idempotencyKey);
      if (existing) {
        if (Number(existing.amount) !== amount || existing.reason !== req.body.reason) {
          throw AppError.conflict(
            "Refund idempotency key was already used for a different request",
          );
        }
        if (existing.status === "failed") {
          throw AppError.conflict(
            "This refund attempt failed; submit a new idempotency key to retry",
          );
        }
        return {
          order,
          payment,
          refund: existing,
          amount,
          idempotencyKey,
          alreadyProcessed: existing.status === "processed",
        };
      }
      if (
        !["captured", "refunded"].includes(payment.status) &&
        !(["cod", "bank-transfer"].includes(payment.provider) && order.status === "Delivered")
      ) {
        throw AppError.conflict("Only captured or delivered cash orders can be refunded");
      }
      const reserved = payment.refunds
        .filter((entry) => entry.status !== "failed")
        .reduce((sum, entry) => sum + Number(entry.amount), 0);
      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        amount > Number(payment.amount) - reserved + 0.001
      ) {
        throw AppError.badRequest("Refund amount exceeds the remaining captured amount");
      }
      const processed = payment.refunds
        .filter((entry) => entry.status === "processed")
        .reduce((sum, entry) => sum + Number(entry.amount), 0);
      if (processed + amount >= Number(payment.amount) - 0.001) {
        assertOrderTransition(order.status, "Refunded");
      }
      payment.refunds.push({
        amount,
        reason: req.body.reason,
        status: "pending",
        idempotencyKey,
      });
      await payment.save({ session });
      return {
        order,
        payment,
        refund: payment.refunds[payment.refunds.length - 1],
        amount,
        idempotencyKey,
        alreadyProcessed: false,
      };
    });
    if (prepared.alreadyProcessed) {
      ok(res, req, { refund: prepared.refund, order: prepared.order }, "Refund already recorded");
      return;
    }
    const providerRefund = await issueProviderRefund(
      prepared.payment,
      prepared.amount,
      req.body.reason,
      { idempotencyKey: prepared.idempotencyKey },
    );
    const completed = await inTransaction(async (session) => {
      const payment = await Payment.findById(prepared.payment._id).session(session);
      const order = await Order.findById(prepared.order._id).session(session);
      const refund = payment?.refunds.find(
        (entry) => entry.idempotencyKey === prepared.idempotencyKey,
      );
      if (!payment || !order || !refund) {
        throw AppError.conflict("Refund could not be reconciled");
      }
      refund.status = providerRefund.status;
      refund.reference = providerRefund.reference;
      if (providerRefund.status === "processed") {
        const totalRefunded = payment.refunds
          .filter((entry) => entry.status === "processed")
          .reduce((sum, entry) => sum + Number(entry.amount), 0);
        if (totalRefunded >= Number(payment.amount) - 0.001) {
          payment.status = "refunded";
          order.paymentStatus = "refunded";
          assertOrderTransition(order.status, "Refunded");
          order.status = "Refunded";
          order.timeline.push({ status: "Refunded", note: req.body.reason, by: req.user?.name });
        } else {
          order.paymentStatus = "partially-refunded";
          order.timeline.push({
            status: order.status,
            note: `Partial refund processed: ${req.body.reason}`,
            by: req.user?.name,
          });
        }
      }
      await Promise.all([payment.save({ session }), order.save({ session })]);
      return { payment, order, refund };
    });
    emitOrderStatus(completed.order);
    await sendTemplatedMail(
      "refund",
      completed.order.customer.email,
      {
        name: completed.order.customer.name,
        orderNumber: completed.order.orderNumber,
        status: completed.refund.status,
        total: prepared.amount,
      },
      completed.order.orderNumber,
    );
    await logActivity(req, {
      action: "refund",
      module: "payments",
      entityId: String(completed.order._id),
      details: { amount: prepared.amount, idempotencyKey: prepared.idempotencyKey },
    });
    if (providerRefund.status === "failed") {
      throw new AppError("Payment provider did not process the refund", 502, {
        code: "REFUND_PROVIDER_FAILED",
      });
    }
    ok(res, req, { refund: completed.refund, order: completed.order }, "Refund recorded");
  },
);
