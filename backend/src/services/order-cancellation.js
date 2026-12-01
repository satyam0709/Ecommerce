import { AppError } from "../lib/AppError.js";
import { Order, Payment } from "../models/commerce.js";
import { issueProviderRefund } from "./payment.js";
import { changeOrderSalesCount, changeOrderStock } from "./inventory.js";
import { releaseCouponRedemption } from "./coupon-redemption.js";
import { assertOrderTransition } from "./order-lifecycle.js";
import { inTransaction } from "./transaction.js";

function totalRefunded(payment) {
  return payment.refunds
    .filter((refund) => refund.status !== "failed")
    .reduce((sum, refund) => sum + Number(refund.amount), 0);
}

export async function cancelOrder({ orderId, userId, reason, req }) {
  const prepared = await inTransaction(async (session) => {
    const filter = { _id: orderId, ...(userId ? { userId } : {}) };
    const order = await Order.findOne(filter).session(session);
    if (!order) {
      throw AppError.notFound("Order not found");
    }
    let payment = await Payment.findOne({ orderId: order._id })
      .sort({ createdAt: -1 })
      .session(session);
    if (order.status !== "Cancelled") {
      assertOrderTransition(order.status, "Cancelled");
      if (order.stockDeducted) {
        await changeOrderStock(order, 1, "cancel", req, session);
        if (order.soldCountApplied) {
          await changeOrderSalesCount(order, -1, session);
        }
        order.stockDeducted = false;
        order.stockReserved = false;
        order.stockReservationExpiresAt = null;
        order.soldCountApplied = false;
      }
      await releaseCouponRedemption(order._id, session);
      order.status = "Cancelled";
      order.timeline.push({ status: "Cancelled", note: reason, by: req.user?.name ?? "system" });
      if (order.paymentStatus === "pending" && payment?.status === "pending") {
        payment.status = "failed";
        payment.failureReason = "Order cancelled before payment";
        await payment.save({ session });
        if (["razorpay", "stripe", "paypal"].includes(payment.provider)) {
          order.paymentStatus = "failed";
        }
      }
    }
    let refund = null;
    if (order.paymentStatus === "paid" || order.paymentStatus === "partially-refunded") {
      if (!payment || !["captured", "refunded"].includes(payment.status)) {
        throw AppError.conflict(
          "A captured payment transaction is required for cancellation refund",
        );
      }
      const idempotencyPrefix = `cancel-${String(order._id)}-`;
      const cancellationRefunds = payment.refunds.filter((entry) =>
        entry.idempotencyKey.startsWith(idempotencyPrefix),
      );
      refund = cancellationRefunds.at(-1) ?? null;
      if (refund?.status === "failed") {
        refund = null;
      }
      if (!refund) {
        const amount = Number(payment.amount) - totalRefunded(payment);
        if (amount <= 0) {
          throw AppError.conflict("No refundable balance remains for this order");
        }
        const idempotencyKey = `${idempotencyPrefix}${cancellationRefunds.length + 1}`;
        payment.refunds.push({
          amount,
          reason,
          status: "pending",
          idempotencyKey,
        });
        refund = payment.refunds[payment.refunds.length - 1];
        await payment.save({ session });
      }
    }
    await order.save({ session });
    return { order, payment, refund };
  });

  if (prepared.refund && prepared.refund.status !== "processed") {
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
        throw AppError.conflict("Cancellation refund could not be reconciled");
      }
      if (refund.status === "processed") {
        return { order, refund };
      }
      refund.status = providerRefund.status;
      refund.reference = providerRefund.reference;
      if (providerRefund.status === "processed") {
        const processed = payment.refunds
          .filter((entry) => entry.status === "processed")
          .reduce((sum, entry) => sum + Number(entry.amount), 0);
        if (processed >= Number(payment.amount) - 0.001) {
          payment.status = "refunded";
          order.paymentStatus = "refunded";
          assertOrderTransition(order.status, "Refunded");
          order.status = "Refunded";
          order.timeline.push({ status: "Refunded", note: refund.reason, by: "system" });
        } else {
          order.paymentStatus = "partially-refunded";
        }
      }
      await Promise.all([payment.save({ session }), order.save({ session })]);
      return { order, refund };
    });
    if (providerRefund.status === "failed") {
      throw new AppError("Payment provider did not process the cancellation refund", 502, {
        code: "REFUND_PROVIDER_FAILED",
      });
    }
    return completed;
  }
  return { order: prepared.order, refund: prepared.refund };
}
