import { AppError } from "../lib/AppError.js";
import { Product, StockMovement } from "../models/catalog.js";
export async function adjustStock(input) {
  const isVariant = Boolean(input.variantSku);
  const stockPath = isVariant ? "variants.$.stock" : "stock";
  const variantFilter = isVariant
    ? {
        variants: {
          $elemMatch: {
            sku: input.variantSku,
            ...(input.quantity < 0
              ? { isEnabled: true, stock: { $gte: Math.abs(input.quantity) } }
              : {}),
          },
        },
      }
    : {};
  const filter = {
    _id: input.productId,
    ...(input.quantity < 0 ? { isActive: true } : {}),
    ...(input.quantity < 0 && !isVariant ? { stock: { $gte: Math.abs(input.quantity) } } : {}),
    ...variantFilter,
  };
  const product = await Product.findOneAndUpdate(
    filter,
    { $inc: { [stockPath]: input.quantity } },
    { returnDocument: "after" },
  ).lean();
  if (!product) {
    const existing = await Product.findById(input.productId).lean();
    if (!existing) {
      throw AppError.notFound("Product not found");
    }
    const variant = isVariant
      ? existing.variants.find((item) => item.sku === input.variantSku)
      : undefined;
    if (isVariant && !variant) {
      throw AppError.notFound(`Variant ${input.variantSku} not found`);
    }
    if (!existing.isActive) {
      throw AppError.badRequest("Product is not available");
    }
    const available = variant ? variant.stock : existing.stock;
    throw AppError.badRequest(`Insufficient stock. Available: ${available}`);
  }
  const variant = isVariant
    ? product.variants.find((item) => item.sku === input.variantSku)
    : undefined;
  const balanceAfter = variant ? variant.stock : product.stock;
  try {
    await StockMovement.create({
      productId: product._id,
      variantSku: input.variantSku ?? "",
      type: input.type,
      quantity: input.quantity,
      balanceAfter,
      reason: input.reason ?? "",
      reference: input.reference ?? "",
      performedBy: input.req?.user?.name ?? "system",
    });
  } catch (error) {
    await Product.updateOne(
      { _id: product._id, ...(isVariant ? { "variants.sku": input.variantSku } : {}) },
      { $inc: { [stockPath]: -input.quantity } },
    );
    throw error;
  }
  return product.hasVariants
    ? product.variants.reduce((sum, item) => sum + item.stock, 0)
    : balanceAfter;
}
export async function assertStock(productId, variantSku, quantity) {
  const product = await Product.findById(productId).lean();
  if (!product || !product.isActive) {
    throw AppError.badRequest("Product is not available");
  }
  const variant = variantSku ? product.variants.find((item) => item.sku === variantSku) : undefined;
  if (variantSku && !variant) {
    throw AppError.badRequest("Selected variation is not available");
  }
  if (variantSku && variant && !variant.isEnabled) {
    throw AppError.badRequest("Selected variation is disabled");
  }
  const available = variant ? variant.stock : product.stock;
  if (available < quantity) {
    throw AppError.badRequest(`Only ${available} item(s) available for ${product.name}`);
  }
}
