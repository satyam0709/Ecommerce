import { AppError } from "../lib/AppError.js";
import { emitOrderStatus, emitToPermission, emitToUser } from "../lib/realtime.js";
import { Order, Payment } from "../models/commerce.js";
import { changeOrderSalesCount, changeOrderStock } from "./inventory.js";
import { commitCouponRedemption, releaseCouponRedemption } from "./coupon-redemption.js";
import { assertOrderTransition } from "./order-lifecycle.js";
import { inTransaction } from "./transaction.js";
import { issueProviderRefund } from "./payment.js";

export async function reconcileProviderRefundInTransaction({
  provider,
  providerPaymentId,
  providerRefundId,
  amount,
  currency,
  status,
  session,
}) {
  const payment = await Payment.findOne({ provider, providerPaymentId }).session(session);
  if (!payment) {
    throw AppError.conflict("Refund webhook does not match a payment");
  }
  const order = await Order.findById(payment.orderId).session(session);
  if (!order) {
    throw AppError.notFound("Order not found");
  }
  if (
    currency &&
    String(payment.currency ?? "INR").toUpperCase() !== String(currency).toUpperCase()
  ) {
    throw AppError.conflict("Refund webhook currency does not match the payment");
  }
  const exactMatch = payment.refunds.find(
    (refund) => refund.reference && refund.reference === providerRefundId,
  );
  const possibleMatches = payment.refunds.filter(
    (refund) =>
      refund.status === "pending" &&
      !refund.reference &&
      Math.abs(Number(refund.amount) - amount) <= 0.01,
  );
  const refund = exactMatch ?? (possibleMatches.length === 1 ? possibleMatches[0] : null);
  if (!refund || Math.abs(Number(refund.amount) - amount) > 0.01) {
    throw AppError.conflict("Refund webhook does not match a recorded refund");
  }
  if (refund.status === "processed" || (refund.status === "failed" && status === "pending")) {
    return { payment, order, refund, duplicate: true };
  }
  refund.reference = providerRefundId;
  refund.status = status;
  if (status === "processed") {
    const processed = payment.refunds
      .filter((entry) => entry.status === "processed")
      .reduce((sum, entry) => sum + Number(entry.amount), 0);
    if (processed >= Number(payment.amount) - 0.001) {
      payment.status = "refunded";
      order.paymentStatus = "refunded";
      assertOrderTransition(order.status, "Refunded");
      order.status = "Refunded";
      order.timeline.push({
        status: "Refunded",
        note: `Provider refund ${providerRefundId} processed`,
        by: "system",
      });
    } else {
      order.paymentStatus = "partially-refunded";
      order.timeline.push({
        status: order.status,
        note: `Provider refund ${providerRefundId} processed`,
        by: "system",
      });
    }
  }
  await Promise.all([payment.save({ session }), order.save({ session })]);
  return { payment, order, refund, duplicate: false };
}

export async function reconcileLatePaymentCapture({ paymentId, providerPaymentId, raw, req }) {
  const prepared = await inTransaction(async (session) => {
    const payment = await Payment.findById(paymentId).session(session);
    if (!payment) {
      throw AppError.notFound("Payment not found");
    }
    const order = await Order.findById(payment.orderId).session(session);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    const expiredReservation =
      order.stockReserved &&
      order.stockReservationExpiresAt &&
      order.stockReservationExpiresAt <= new Date();
    const previouslyCancelled = payment.status === "failed" && order.status === "Cancelled";
    if (!expiredReservation && !previouslyCancelled && payment.status !== "captured") {
      throw AppError.conflict("Payment is not a late capture");
    }
    if (payment.status === "refunded" || order.paymentStatus === "refunded") {
      return { payment, order, refund: null, alreadyRefunded: true };
    }
    if (order.stockReserved && order.stockDeducted) {
      await changeOrderStock(order, 1, "cancel", req, session);
      if (order.soldCountApplied) {
        await changeOrderSalesCount(order, -1, session);
      }
      await releaseCouponRedemption(order._id, session);
      order.stockDeducted = false;
      order.stockReserved = false;
      order.stockReservationExpiresAt = null;
      order.soldCountApplied = false;
    }
    if (order.status !== "Cancelled") {
      assertOrderTransition(order.status, "Cancelled");
      order.status = "Cancelled";
      order.timeline.push({
        status: "Cancelled",
        note: "Payment was captured after its inventory reservation expired",
        by: "system",
      });
    }
    payment.status = "captured";
    payment.providerPaymentId = providerPaymentId || payment.providerPaymentId;
    payment.raw = { ...payment.raw, ...(raw ?? {}) };
    payment.failureReason = "";
    order.paymentStatus = "paid";
    const existing = payment.refunds.find((entry) =>
      entry.idempotencyKey.startsWith(`late-capture-${String(payment._id)}`),
    );
    if (existing?.status === "pending") {
      await Promise.all([payment.save({ session }), order.save({ session })]);
      return { payment, order, refund: existing, alreadyRefunded: false };
    }
    const attempt =
      payment.refunds.filter((entry) =>
        entry.idempotencyKey.startsWith(`late-capture-${String(payment._id)}`),
      ).length + 1;
    payment.refunds.push({
      amount: Number(payment.amount),
      reason: "Payment captured after inventory reservation expired",
      status: "pending",
      attempt,
      idempotencyKey: `late-capture-${String(payment._id)}-${attempt}`,
    });
    const refundEntry = payment.refunds[payment.refunds.length - 1];
    order.timeline.push({
      status: "Cancelled",
      note: "An idempotent refund was initiated for the late payment",
      by: "system",
    });
    await Promise.all([payment.save({ session }), order.save({ session })]);
    return { payment, order, refund: refundEntry, alreadyRefunded: false };
  });
  if (prepared.alreadyRefunded || !prepared.refund) {
    return prepared;
  }
  const providerRefund =
    prepared.payment.mode === "demo"
      ? { status: "processed", reference: "demo-no-charge" }
      : await issueProviderRefund(
          prepared.payment,
          Number(prepared.refund.amount),
          prepared.refund.reason,
          { idempotencyKey: prepared.refund.idempotencyKey },
        );
  const completed = await inTransaction(async (session) => {
    const payment = await Payment.findById(prepared.payment._id).session(session);
    const order = await Order.findById(prepared.order._id).session(session);
    const refund = payment?.refunds.find(
      (entry) => entry.idempotencyKey === prepared.refund.idempotencyKey,
    );
    if (!payment || !order || !refund) {
      throw AppError.conflict("Late payment refund could not be reconciled");
    }
    if (refund.status !== "processed") {
      refund.status = providerRefund.status;
      refund.reference = providerRefund.reference;
      if (providerRefund.status === "processed") {
        payment.status = "refunded";
        order.paymentStatus = "refunded";
        assertOrderTransition(order.status, "Refunded");
        order.status = "Refunded";
        order.timeline.push({
          status: "Refunded",
          note: "Late payment refund processed",
          by: "system",
        });
      }
      await Promise.all([payment.save({ session }), order.save({ session })]);
    }
    return { payment, order, refund };
  });
  if (providerRefund.status === "failed") {
    throw new AppError("Late payment refund failed and requires reconciliation", 502, {
      code: "REFUND_PROVIDER_FAILED",
    });
  }
  return completed;
}

export async function capturePaymentInTransaction({
  paymentId,
  providerPaymentId,
  raw,
  req,
  session,
}) {
  const payment = await Payment.findById(paymentId).session(session);
  if (!payment) {
    throw AppError.notFound("Payment not found");
  }
  const order = await Order.findById(payment.orderId).session(session);
  if (!order) {
    throw AppError.notFound("Order not found");
  }
  if (order.paymentStatus === "paid") {
    return { order, payment, alreadyPaid: true };
  }
  if (payment.status !== "pending" || order.paymentStatus !== "pending") {
    throw AppError.conflict("This payment is no longer pending");
  }
  const legacyUnreservedOrder =
    !order.stockDeducted &&
    !order.stockReserved &&
    !order.stockReservationExpiresAt &&
    order.status === "Order Placed";
  if (
    !legacyUnreservedOrder &&
    (!order.stockDeducted ||
      !order.stockReserved ||
      !order.stockReservationExpiresAt ||
      order.stockReservationExpiresAt <= new Date())
  ) {
    throw AppError.conflict("The payment reservation has expired");
  }
  assertOrderTransition(order.status, "Order Confirmed");
  if (legacyUnreservedOrder) {
    await changeOrderStock(order, -1, "order", req, session);
    order.stockDeducted = true;
  }
  if (!order.soldCountApplied) {
    await changeOrderSalesCount(order, 1, session);
    order.soldCountApplied = true;
  }
  order.stockReserved = false;
  order.stockReservationExpiresAt = null;
  order.paymentStatus = "paid";
  order.status = "Order Confirmed";
  order.timeline.push({
    status: "Order Confirmed",
    note: `Payment captured via ${payment.provider}`,
  });
  payment.status = "captured";
  payment.providerPaymentId = providerPaymentId || payment.providerPaymentId;
  payment.raw = { ...payment.raw, ...(raw ?? {}) };
  await Promise.all([order.save({ session }), payment.save({ session })]);
  await commitCouponRedemption(order._id, session);
  return { order, payment, alreadyPaid: false };
}

export async function failPaymentInTransaction({ paymentId, reason, req, session }) {
  const payment = await Payment.findById(paymentId).session(session);
  if (!payment) {
    throw AppError.notFound("Payment not found");
  }
  const order = await Order.findById(payment.orderId).session(session);
  if (!order) {
    throw AppError.notFound("Order not found");
  }
  if (payment.status !== "pending" || order.paymentStatus !== "pending") {
    return { order, payment, ignored: true };
  }
  if (order.stockReserved && order.stockDeducted) {
    await changeOrderStock(order, 1, "cancel", req, session);
    if (order.soldCountApplied) {
      await changeOrderSalesCount(order, -1, session);
    }
    order.stockDeducted = false;
    order.soldCountApplied = false;
    order.stockReserved = false;
    order.stockReservationExpiresAt = null;
  }
  await releaseCouponRedemption(order._id, session);
  if (order.status !== "Cancelled") {
    assertOrderTransition(order.status, "Cancelled");
    order.status = "Cancelled";
    order.timeline.push({ status: "Cancelled", note: reason, by: "system" });
  }
  order.paymentStatus = "failed";
  payment.status = "failed";
  payment.failureReason = reason;
  await Promise.all([order.save({ session }), payment.save({ session })]);
  return { order, payment, ignored: false };
}

export async function expireOnlineReservations(now = new Date(), batchSize = 100) {
  const expired = await Order.find({
    stockReserved: true,
    paymentStatus: "pending",
    stockReservationExpiresAt: { $lte: now },
  })
    .select("_id")
    .sort({ stockReservationExpiresAt: 1 })
    .limit(batchSize)
    .lean();
  let released = 0;
  for (const { _id } of expired) {
    const changed = await inTransaction(async (session) => {
      const order = await Order.findOne({
        _id,
        stockReserved: true,
        paymentStatus: "pending",
        stockReservationExpiresAt: { $lte: now },
      }).session(session);
      if (!order) {
        return false;
      }
      const payment = await Payment.findOne({
        orderId: order._id,
        status: "pending",
      }).session(session);
      if (!payment) {
        throw AppError.conflict("An expired reservation has no pending payment record");
      }
      await changeOrderStock(order, 1, "cancel", null, session);
      if (order.soldCountApplied) {
        await changeOrderSalesCount(order, -1, session);
      }
      await releaseCouponRedemption(order._id, session);
      order.stockDeducted = false;
      order.stockReserved = false;
      order.stockReservationExpiresAt = null;
      order.soldCountApplied = false;
      order.paymentStatus = "failed";
      order.status = "Cancelled";
      order.timeline.push({
        status: "Cancelled",
        note: "Online payment reservation expired",
        by: "system",
      });
      payment.status = "failed";
      payment.failureReason = "Online payment reservation expired";
      await Promise.all([order.save({ session }), payment.save({ session })]);
      return true;
    });
    if (changed) {
      released += 1;
    }
  }
  return released;
}

export function emitPaymentRealtimeEvent({ order, payment, status, reason }) {
  if (!order || !payment) return;
  const event = status === "captured" ? "payment:confirmed" : "payment:failed";
  const payload = {
    orderId: String(order._id),
    orderNumber: order.orderNumber,
    paymentId: String(payment._id),
    status,
    amount: payment.amount,
    ...(reason ? { reason } : {}),
  };
  emitToPermission("orders:view", event, payload);
  emitToPermission("payments:view", event, payload);
  if (order.userId) {
    emitToUser(order.userId, event, payload);
  }
  emitOrderStatus(order);
}

export async function capturePayment({ paymentId, providerPaymentId, raw, req }) {
  const result = await inTransaction((session) =>
    capturePaymentInTransaction({ paymentId, providerPaymentId, raw, req, session }),
  );
  if (!result.alreadyPaid) {
    emitPaymentRealtimeEvent({
      order: result.order,
      payment: result.payment,
      status: "captured",
    });
  }
  return result;
}

export async function failPayment({ paymentId, reason, req }) {
  const result = await inTransaction((session) =>
    failPaymentInTransaction({ paymentId, reason, req, session }),
  );
  if (!result.ignored) {
    emitPaymentRealtimeEvent({
      order: result.order,
      payment: result.payment,
      status: "failed",
      reason,
    });
  }
  return result;
}
