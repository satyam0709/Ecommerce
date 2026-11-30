import { AppError } from "../lib/AppError.js";
import { roundMoney } from "../lib/utils.js";
import { isValidObjectId } from "mongoose";
import { Product } from "../models/catalog.js";
import { Coupon, ShippingMethod } from "../models/commerce.js";
import { Setting } from "../models/system.js";
import { calculateTax } from "./tax.js";
export async function resolveLines(inputs) {
  const ids = [...new Set(inputs.map((input) => input.productId))];
  const products = await Product.find({ _id: { $in: ids } }).lean();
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
export async function evaluateCoupon(code, userId, subtotal, lines, orderCount = 1) {
  const coupon = await Coupon.findOne({ code: code.toUpperCase().trim() }).lean();
  if (!coupon || !coupon.isActive) {
    throw AppError.badRequest("Invalid coupon code");
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    throw AppError.badRequest("This coupon has expired");
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw AppError.badRequest("This coupon has reached its usage limit");
  }
  if (subtotal < coupon.minCartAmount) {
    throw AppError.badRequest(`Add items worth ${coupon.minCartAmount} more to use this coupon`);
  }
  if (
    coupon.customerIds.length > 0 &&
    (!userId || !coupon.customerIds.some((id) => String(id) === userId))
  ) {
    throw AppError.badRequest("This coupon is not available for your account");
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
  const eligibleTotal = eligible.reduce((sum, line) => sum + line.lineTotal, 0);
  const rawDiscount =
    coupon.type === "percent" ? (eligibleTotal * coupon.value) / 100 : coupon.value;
  const discount = roundMoney(
    Math.min(rawDiscount, coupon.maxDiscount > 0 ? coupon.maxDiscount : rawDiscount, subtotal),
  );
  return { coupon, discount, freeShipping: coupon.freeShipping };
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
      )
    : null;
  const shippingSettings = await Setting.findOne({ key: "shipping" }).lean();
  const shippingConfig = shippingSettings?.value ?? {};
  const defaultCharge = Number(shippingConfig.defaultCharge ?? 49);
  const freeShippingThreshold = Number(shippingConfig.freeShippingThreshold ?? 999);
  let shippingMethod = null;
  if (input.shippingMethodId) {
    if (!isValidObjectId(input.shippingMethodId)) {
      throw AppError.badRequest("Selected shipping method is unavailable");
    }
    shippingMethod = await ShippingMethod.findOne({
      _id: input.shippingMethodId,
      isActive: true,
    }).lean();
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
  const tax = await calculateTax(
    input.lines.map((line) => ({
      amount: line.lineTotal,
      productId: line.productId,
      categoryId: line.categoryId,
      hsnCode: line.hsnCode,
    })),
    input.shippingState ?? "",
  );
  const discount = evaluation?.discount ?? 0;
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
  };
}
