import { AppError } from "../lib/AppError.js";
import { Coupon, CouponRedemption } from "../models/commerce.js";

export function couponCustomerKey(email) {
  return String(email ?? "")
    .trim()
    .toLowerCase();
}

export async function redeemCoupon({ couponId, orderId, customerEmail, discount, session }) {
  if (!couponId) {
    return null;
  }
  const coupon = await Coupon.findById(couponId).session(session).lean();
  if (
    !coupon ||
    !coupon.isActive ||
    (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now())
  ) {
    throw AppError.conflict("Coupon is no longer available");
  }
  const customerKey = couponCustomerKey(customerEmail);
  if (
    coupon.perCustomerLimit > 0 &&
    (await CouponRedemption.countDocuments({
      couponId,
      customerKey,
      status: { $in: ["reserved", "redeemed"] },
    }).session(session)) >= coupon.perCustomerLimit
  ) {
    throw AppError.conflict("This coupon has reached its per-customer usage limit");
  }
  const usageFilter = { _id: couponId, isActive: true };
  if (coupon.usageLimit > 0) {
    usageFilter.usedCount = { $lt: coupon.usageLimit };
  }
  const claimed = await Coupon.findOneAndUpdate(
    usageFilter,
    { $inc: { usedCount: 1 } },
    { returnDocument: "after", session },
  );
  if (!claimed) {
    throw AppError.conflict("This coupon has reached its usage limit");
  }
  const [redemption] = await CouponRedemption.create(
    [
      {
        couponId,
        orderId,
        customerKey,
        status: "reserved",
        discount,
      },
    ],
    { session },
  );
  return redemption;
}

export async function commitCouponRedemption(orderId, session) {
  await CouponRedemption.updateOne(
    { orderId, status: "reserved" },
    { $set: { status: "redeemed" } },
    { session },
  );
}

export async function releaseCouponRedemption(orderId, session) {
  const redemption = await CouponRedemption.findOneAndUpdate(
    { orderId, status: { $in: ["reserved", "redeemed"] } },
    { $set: { status: "released" } },
    { returnDocument: "after", session },
  );
  if (!redemption) {
    return false;
  }
  const result = await Coupon.updateOne(
    { _id: redemption.couponId, usedCount: { $gt: 0 } },
    { $inc: { usedCount: -1 } },
    { session },
  );
  if (result.modifiedCount !== 1) {
    throw AppError.conflict("Coupon redemption count could not be restored consistently");
  }
  return true;
}
