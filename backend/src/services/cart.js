import { AppError } from "../lib/AppError.js";
import { emitToUser } from "../lib/realtime.js";
import { roundMoney } from "../lib/utils.js";
import { isValidObjectId } from "mongoose";
import { Product } from "../models/catalog.js";
import { Cart, Coupon, CouponRedemption, ShippingMethod } from "../models/commerce.js";
import { Setting } from "../models/system.js";
import { calculateTax } from "./tax.js";
import { couponCustomerKey } from "./coupon-redemption.js";

export function sanitizeSessionId(raw) {
  const cleaned = String(raw ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 128);
  return cleaned || "anonymous";
}

export async function mergeGuestCart(userId, rawSessionId) {
  const sid = sanitizeSessionId(rawSessionId);
  if (!userId || !sid || sid === "anonymous" || sid === "server") {
    return null;
  }
  const guestCart = await Cart.findOneAndDelete({ userId: null, sessionId: sid });
  if (!guestCart || (guestCart.items.length === 0 && !guestCart.couponCode)) {
    return null;
  }
  let userCart = await Cart.findOne({ userId });
  if (!userCart) {
    userCart = await Cart.create({ userId, sessionId: "", items: [] });
  }
  const productIds = [...new Set(guestCart.items.map((item) => String(item.productId)))];
  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds }, isActive: true }).lean()
    : [];
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  for (const guestItem of guestCart.items) {
    const product = productMap.get(String(guestItem.productId));
    if (!product) continue;
    let availableStock = Number(product.stock ?? 0);
    if (guestItem.variantSku) {
      const variant = (product.variants ?? []).find(
        (v) => v.sku === guestItem.variantSku && v.isEnabled !== false,
      );
      if (!variant) continue;
      availableStock = Number(variant.stock ?? 0);
    }
    if (availableStock <= 0) continue;

    const existing = userCart.items.find(
      (item) =>
        String(item.productId) === String(guestItem.productId) &&
        item.variantSku === guestItem.variantSku,
    );
    if (existing) {
      existing.quantity = Math.min(99, availableStock, existing.quantity + guestItem.quantity);
    } else {
      userCart.items.push({
        productId: guestItem.productId,
        variantSku: guestItem.variantSku,
        size: guestItem.size,
        color: guestItem.color,
        quantity: Math.min(99, availableStock, guestItem.quantity),
      });
    }
  }

  if (!userCart.couponCode && guestCart.couponCode) {
    userCart.couponCode = guestCart.couponCode;
  }
  await userCart.save();
  emitToUser(String(userId), "cart:updated", {
    itemCount: userCart.items.length,
  });
  return userCart;
}
export async function resolveLines(inputs, session) {
  const ids = [...new Set(inputs.map((input) => input.productId))];
  const productQuery = Product.find({ _id: { $in: ids } });
  if (session) {
    productQuery.session(session);
  }
  const products = await productQuery.lean();
  const map = new Map(products.map((product) => [String(product._id), product]));
  return inputs.map((input) => {
    const product = map.get(String(input.productId));
    if (!product) {
      throw AppError.badRequest("A product in your cart is no longer available");
    }
    const variant = input.variantSku
      ? product.variants.find((item) => item.sku === input.variantSku)
      : undefined;
    if (input.variantSku && !variant) {
      throw AppError.badRequest(`Variation ${input.variantSku} is no longer available`);
    }
    const unitPrice =
      variant && variant.price > 0
        ? variant.price
        : product.discountedPrice || product.regularPrice;
    return {
      id: String(input._id ?? product._id),
      productId: String(product._id),
      name: product.name,
      image: product.images[0] ?? "",
      sku: input.variantSku || product.sku,
      variantSku: input.variantSku ?? "",
      size: variant?.size ?? input.size ?? "",
      color: variant?.color ?? input.color ?? "",
      quantity: input.quantity,
      unitPrice: roundMoney(unitPrice),
      lineTotal: roundMoney(unitPrice * input.quantity),
      stock: variant ? variant.stock : product.stock,
      hsnCode: product.hsnCode,
      categoryId: String(product.categoryId ?? ""),
      available:
        Boolean(product.isActive) &&
        (variant
          ? variant.isEnabled && variant.stock >= input.quantity
          : product.stock >= input.quantity),
    };
  });
}
export async function evaluateCoupon(
  code,
  userId,
  subtotal,
  lines,
  orderCount = 1,
  { session, customerEmail } = {},
) {
  const couponQuery = Coupon.findOne({ code: code.toUpperCase().trim() });
  if (session) {
    couponQuery.session(session);
  }
  const coupon = await couponQuery.lean();
  if (!coupon || !coupon.isActive) {
    throw AppError.badRequest("Invalid coupon code");
  }
  if (
    !Number.isFinite(coupon.value) ||
    coupon.value <= 0 ||
    (coupon.type === "percent" && coupon.value > 100)
  ) {
    throw AppError.badRequest("This coupon is misconfigured and cannot be applied");
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    throw AppError.badRequest("This coupon has expired");
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw AppError.badRequest("This coupon has reached its usage limit");
  }
  if (subtotal < coupon.minCartAmount) {
    const needed = roundMoney(coupon.minCartAmount - subtotal);
    throw AppError.badRequest(
      `Minimum cart amount is ₹${coupon.minCartAmount}. Add items worth ₹${needed} more to use this coupon.`,
    );
  }
  if (
    coupon.customerIds.length > 0 &&
    (!userId || !coupon.customerIds.some((id) => String(id) === userId))
  ) {
    throw AppError.badRequest("This coupon is not available for your account");
  }
  if (coupon.perCustomerLimit > 0 && customerEmail) {
    const customerKey = couponCustomerKey(customerEmail);
    const redemptionQuery = CouponRedemption.countDocuments({
      couponId: coupon._id,
      customerKey,
      status: { $in: ["reserved", "redeemed"] },
    });
    if (session) {
      redemptionQuery.session(session);
    }
    if ((await redemptionQuery) >= coupon.perCustomerLimit) {
      throw AppError.badRequest("This coupon has reached its per-customer usage limit");
    }
  }
  if (coupon.firstOrderOnly && orderCount > 0) {
    throw AppError.badRequest("This coupon is valid for first orders only");
  }
  const eligible = lines.filter((line) => {
    if (coupon.productIds.length > 0) {
      return coupon.productIds.some((id) => String(id) === line.productId);
    }
    if (coupon.categoryIds.length > 0) {
      return coupon.categoryIds.some((id) => String(id) === line.categoryId);
    }
    return true;
  });
  if (eligible.length === 0) {
    throw AppError.badRequest("This coupon does not apply to the items in your cart");
  }
  const eligibleTotal = roundMoney(eligible.reduce((sum, line) => sum + line.lineTotal, 0));
  const rawDiscount =
    coupon.type === "percent" ? (eligibleTotal * coupon.value) / 100 : coupon.value;
  const discount = roundMoney(
    Math.min(
      rawDiscount,
      coupon.maxDiscount > 0 ? coupon.maxDiscount : rawDiscount,
      eligibleTotal,
      subtotal,
    ),
  );
  return {
    coupon,
    discount,
    freeShipping: coupon.freeShipping,
    eligibleLineIds: eligible.map((line) => String(line.id)),
  };
}
export async function computeTotals(input) {
  const subtotal = roundMoney(input.lines.reduce((sum, line) => sum + line.lineTotal, 0));
  const evaluation = input.code
    ? await evaluateCoupon(
        input.code,
        input.userId ?? null,
        subtotal,
        input.lines,
        input.orderCount ?? 1,
        { session: input.session, customerEmail: input.customerEmail },
      )
    : null;
  const shippingSettingsQuery = Setting.findOne({ key: "shipping" });
  if (input.session) {
    shippingSettingsQuery.session(input.session);
  }
  const shippingSettings = await shippingSettingsQuery.lean();
  const shippingConfig = shippingSettings?.value ?? {};
  const defaultCharge = Number(shippingConfig.defaultCharge ?? 49);
  const freeShippingThreshold = Number(shippingConfig.freeShippingThreshold ?? 999);
  let shippingMethod = null;
  if (!input.shippingMethodId) {
    const shippingMethodsQuery = ShippingMethod.countDocuments({ isActive: true });
    if (input.session) {
      shippingMethodsQuery.session(input.session);
    }
    if ((await shippingMethodsQuery) > 0) {
      throw AppError.badRequest("Select an available shipping method for your address");
    }
  }
  if (input.shippingMethodId) {
    if (!isValidObjectId(input.shippingMethodId)) {
      throw AppError.badRequest("Selected shipping method is unavailable");
    }
    const shippingMethodQuery = ShippingMethod.findOne({
      _id: input.shippingMethodId,
      isActive: true,
    });
    if (input.session) {
      shippingMethodQuery.session(input.session);
    }
    shippingMethod = await shippingMethodQuery.lean();
    if (!shippingMethod) {
      throw AppError.badRequest("Selected shipping method is unavailable");
    }
    const postalCode = String(input.shippingPostalCode ?? "").trim();
    const state = String(input.shippingState ?? "")
      .trim()
      .toLowerCase();
    const pincodes = shippingMethod.pincodes ?? [];
    const locations = shippingMethod.locations ?? [];
    const hasCoverage = pincodes.length > 0 || locations.length > 0;
    const servesPostalCode = postalCode && pincodes.includes(postalCode);
    const servesState =
      state && locations.some((location) => String(location).trim().toLowerCase() === state);
    if (hasCoverage && !servesPostalCode && !servesState) {
      throw AppError.badRequest("Selected shipping method does not serve this address");
    }
  }
  let shippingCharges = shippingMethod?.price ?? defaultCharge;
  if (shippingMethod && shippingMethod.freeAbove > 0 && subtotal >= shippingMethod.freeAbove) {
    shippingCharges = 0;
  } else if (!shippingMethod && freeShippingThreshold > 0 && subtotal >= freeShippingThreshold) {
    shippingCharges = 0;
  }
  if (evaluation?.freeShipping) {
    shippingCharges = 0;
  }
  const discount = evaluation?.discount ?? 0;
  const eligibleIds = new Set(evaluation?.eligibleLineIds ?? []);
  const eligibleSubtotal = input.lines.reduce(
    (sum, line) => sum + (eligibleIds.has(String(line.id)) ? line.lineTotal : 0),
    0,
  );
  const eligibleIndexes = input.lines
    .map((line, index) => (eligibleIds.has(String(line.id)) ? index : -1))
    .filter((index) => index >= 0);
  const lineDiscounts = input.lines.map(() => 0);
  let allocatedDiscount = 0;
  for (const [eligibleIndex, lineIndex] of eligibleIndexes.entries()) {
    const line = input.lines[lineIndex];
    const lineDiscount =
      eligibleIndex === eligibleIndexes.length - 1
        ? roundMoney(discount - allocatedDiscount)
        : roundMoney((discount * line.lineTotal) / eligibleSubtotal);
    lineDiscounts[lineIndex] = lineDiscount;
    allocatedDiscount = roundMoney(allocatedDiscount + lineDiscount);
  }
  const taxLines = input.lines.map((line, index) => ({
    ...line,
    amount: roundMoney(line.lineTotal - lineDiscounts[index]),
  }));
  const tax = await calculateTax(
    taxLines.map((line) => ({
      amount: line.amount,
      productId: line.productId,
      categoryId: line.categoryId,
      hsnCode: line.hsnCode,
    })),
    input.shippingState ?? "",
    input.session,
  );
  const total = roundMoney(Math.max(0, subtotal - discount + shippingCharges + tax.total));
  return {
    subtotal,
    discount,
    shippingCharges,
    tax,
    total,
    couponCode: evaluation?.coupon.code ?? "",
    couponId: evaluation?.coupon._id ?? null,
    freeShipping: evaluation?.freeShipping ?? false,
    lineDiscounts,
    lineTaxes: tax.lines.map((line) => line.total),
  };
}
