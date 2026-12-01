import { AppError } from "../lib/AppError.js";
import { generateOrderNumber, roundMoney } from "../lib/utils.js";
import { Cart, Coupon, Order, Payment } from "../models/commerce.js";
import { Setting } from "../models/system.js";
import { User } from "../models/identity.js";
import { computeTotals, resolveLines } from "./cart.js";
import {
  commitCouponRedemption,
  redeemCoupon,
  releaseCouponRedemption,
} from "./coupon-redemption.js";
import { createProviderPayment, assertGatewayEnabled } from "./payment.js";
import { changeOrderSalesCount, changeOrderStock } from "./inventory.js";
import { issueGuestOrderToken } from "./guest-order.js";
import { inTransaction } from "./transaction.js";

const ONLINE_PROVIDERS = new Set(["razorpay", "stripe", "paypal"]);
export const ONLINE_STOCK_RESERVATION_MS = 15 * 60 * 1000;

function cartFilter(req) {
  return req.user
    ? { userId: req.user.id }
    : {
        userId: null,
        sessionId: String(req.body.sessionId ?? req.get("x-session-id") ?? "anonymous"),
      };
}

async function releaseFailedCheckout(orderId) {
  await inTransaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (!order || !order.stockDeducted) {
      return;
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
      note: "Payment provider order could not be created",
      by: "system",
    });
    await order.save({ session });
    await Payment.updateMany(
      { orderId: order._id, status: "pending" },
      { $set: { status: "failed", failureReason: "Provider order creation failed" } },
      { session },
    );
  });
}

export async function createCheckoutOrder(req) {
  const { paymentMethod } = req.body;
  await assertGatewayEnabled(paymentMethod);
  const checkout = await inTransaction(async (session) => {
    const cart = await Cart.findOne(cartFilter(req)).session(session);
    if (!cart || cart.items.length === 0) {
      throw AppError.badRequest("Your cart is empty");
    }
    const originalCartItems = cart.items.map((item) => item.toObject());
    const originalCouponCode = cart.couponCode;
    const lines = await resolveLines(
      cart.items.map((item) => ({
        _id: String(item._id),
        productId: String(item.productId),
        variantSku: item.variantSku,
        quantity: item.quantity,
        size: item.size,
        color: item.color,
      })),
      session,
    );
    const unavailable = lines.find((line) => !line.available);
    if (unavailable) {
      throw AppError.badRequest(
        `${unavailable.name} is out of stock. Update your cart and try again.`,
      );
    }
    const explicitEmail = req.user?.email ?? req.body.shippingAddress.email ?? "";
    const customerEmail =
      explicitEmail ||
      `${req.body.shippingAddress.fullName.toLowerCase().replace(/\s+/g, ".")}@guest.local`;
    const orderFilter = {
      status: { $ne: "Cancelled" },
      ...(req.user
        ? { $or: [{ userId: req.user.id }, { "customer.email": customerEmail }] }
        : { "customer.email": customerEmail }),
    };
    const orderCount = await Order.countDocuments(orderFilter).session(session);
    const totals = await computeTotals({
      lines,
      shippingMethodId: req.body.shippingMethodId ?? null,
      shippingPostalCode: req.body.shippingAddress.postalCode,
      shippingState: req.body.shippingAddress.state,
      code: req.body.code ?? cart.couponCode ?? undefined,
      userId: req.user?.id ?? null,
      customerEmail: explicitEmail,
      orderCount,
      session,
    });
    if (totals.couponId) {
      const coupon = await Coupon.findById(totals.couponId).session(session).lean();
      if (coupon?.perCustomerLimit > 0 && !explicitEmail) {
        throw AppError.badRequest("An email address is required to use this coupon");
      }
    }
    const orderNumber = generateOrderNumber();
    const isOnline = ONLINE_PROVIDERS.has(paymentMethod);
    const lineItems = lines.map((line, index) => {
      const lineDiscount = totals.lineDiscounts[index] ?? 0;
      const lineTax = totals.lineTaxes[index] ?? 0;
      return {
        productId: line.productId,
        name: line.name,
        image: line.image,
        sku: line.sku,
        variantSku: line.variantSku,
        size: line.size,
        color: line.color,
        price: line.unitPrice,
        quantity: line.quantity,
        discount: lineDiscount,
        tax: lineTax,
        hsnCode: line.hsnCode,
        total: roundMoney(line.lineTotal - lineDiscount + lineTax),
      };
    });
    const [order] = await Order.create(
      [
        {
          orderNumber,
          invoiceNumber: `INV-${orderNumber}`,
          userId: req.user?.id ?? null,
          customer: {
            name: req.body.shippingAddress.fullName,
            email: customerEmail,
            mobile: req.body.shippingAddress.phone,
          },
          items: lineItems,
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
          paymentMethod,
          paymentStatus: "pending",
          status: "Order Placed",
          timeline: [
            { status: "Order Placed", note: req.body.notes || "Order placed by customer" },
          ],
          internalNotes: req.body.notes ? [req.body.notes] : [],
          stockDeducted: true,
          stockReserved: isOnline,
          stockReservationExpiresAt: isOnline
            ? new Date(Date.now() + ONLINE_STOCK_RESERVATION_MS)
            : null,
          soldCountApplied: !isOnline,
        },
      ],
      { session },
    );
    await changeOrderStock(order, -1, "order", req, session);
    if (!isOnline) {
      await changeOrderSalesCount(order, 1, session);
    }
    if (totals.couponId) {
      await redeemCoupon({
        couponId: totals.couponId,
        orderId: order._id,
        customerEmail: explicitEmail,
        discount: totals.discount,
        session,
      });
      if (!isOnline) {
        await commitCouponRedemption(order._id, session);
      }
    }
    const [payment] = await Payment.create(
      [
        {
          orderId: order._id,
          provider: paymentMethod,
          amount: totals.total,
          currency: "INR",
          status: "pending",
          mode: "test",
        },
      ],
      { session },
    );
    cart.items = [];
    cart.couponCode = "";
    await cart.save({ session });
    if (req.user && req.body.saveAddress) {
      await User.updateOne(
        { _id: req.user.id },
        {
          $push: {
            addresses: { ...req.body.shippingAddress, label: "Shipping", isDefault: false },
          },
        },
        { session },
      );
    }
    return {
      order,
      payment,
      totals,
      cartId: cart._id,
      cartItems: originalCartItems,
      cartCouponCode: originalCouponCode,
    };
  });

  let provider;
  try {
    provider = await createProviderPayment({
      provider: paymentMethod,
      amount: checkout.totals.total,
      currency: "INR",
      orderNumber: checkout.order.orderNumber,
      customerEmail: checkout.order.customer.email,
      customerName: checkout.order.customer.name,
    });
    if (!provider.providerOrderId) {
      throw new Error("Payment provider did not return an order identifier");
    }
    const updatedPayment = await Payment.updateOne(
      { _id: checkout.payment._id, status: "pending" },
      {
        $set: {
          providerOrderId: provider.providerOrderId,
          mode: provider.mode,
          raw: provider.raw ?? {},
        },
      },
    );
    if (updatedPayment.modifiedCount !== 1) {
      throw new Error("Pending payment record disappeared before provider setup completed");
    }
  } catch (error) {
    await releaseFailedCheckout(checkout.order._id);
    await inTransaction(async (session) => {
      await Cart.updateOne(
        { _id: checkout.cartId, items: { $size: 0 } },
        { $set: { items: checkout.cartItems, couponCode: checkout.cartCouponCode } },
        { session },
      );
    });
    throw error;
  }

  let lookupToken;
  if (!req.user) {
    lookupToken = issueGuestOrderToken(checkout.order);
  }
  const site = await Setting.findOne({ key: "site" }).lean();
  return {
    order: req.user
      ? checkout.order
      : {
          _id: checkout.order._id,
          orderNumber: checkout.order.orderNumber,
          status: checkout.order.status,
          paymentStatus: checkout.order.paymentStatus,
          total: checkout.order.total,
          currency: checkout.order.currency,
          createdAt: checkout.order.createdAt,
        },
    lookupToken,
    payment: {
      provider: paymentMethod,
      providerOrderId: provider.providerOrderId,
      checkoutUrl: provider.checkoutUrl,
      publicKey: provider.publicKey,
      mode: provider.mode,
      amount: checkout.totals.total,
      currency: "INR",
    },
    customerEmail: checkout.order.customer.email,
    adminEmail: site?.value?.adminEmail ?? "",
  };
}
