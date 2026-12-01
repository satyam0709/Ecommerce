import { AppError } from "../lib/AppError.js";
import { emitToPermission, emitToProduct } from "../lib/realtime.js";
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
    { returnDocument: "after", ...(input.session ? { session: input.session } : {}) },
  ).lean();
  if (!product) {
    const existingQuery = Product.findById(input.productId);
    if (input.session) {
      existingQuery.session(input.session);
    }
    const existing = await existingQuery.lean();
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
    const movement = {
      productId: product._id,
      variantSku: input.variantSku ?? "",
      type: input.type,
      quantity: input.quantity,
      balanceAfter,
      reason: input.reason ?? "",
      reference: input.reference ?? "",
      performedBy: input.req?.user?.name ?? "system",
    };
    if (input.session) {
      await StockMovement.create([movement], { session: input.session });
    } else {
      await StockMovement.create(movement);
    }
  } catch (error) {
    await Product.updateOne(
      { _id: product._id, ...(isVariant ? { "variants.sku": input.variantSku } : {}) },
      { $inc: { [stockPath]: -input.quantity } },
      input.session ? { session: input.session } : {},
    );
    throw error;
  }
  const totalStock = product.hasVariants
    ? product.variants.reduce((sum, item) => sum + item.stock, 0)
    : balanceAfter;
  emitToProduct(product._id, "product:stock", {
    productId: String(product._id),
    variantSku: input.variantSku ?? "",
    stock: balanceAfter,
    totalStock,
    inStock: totalStock > 0,
  });
  const threshold = product.lowStockThreshold ?? 5;
  if (balanceAfter <= 0) {
    emitToPermission("inventory:view", "inventory:out-of-stock", {
      productId: String(product._id),
      name: product.name,
      variantSku: input.variantSku ?? "",
      stock: 0,
    });
  } else if (balanceAfter <= threshold) {
    emitToPermission("inventory:view", "inventory:low-stock", {
      productId: String(product._id),
      name: product.name,
      variantSku: input.variantSku ?? "",
      stock: balanceAfter,
      threshold,
    });
  }
  return totalStock;
}
export async function changeOrderStock(order, direction, type, req, session) {
  if (!session) {
    throw new Error("Order stock changes require a MongoDB transaction");
  }
  for (const item of order.items) {
    await adjustStock({
      productId: item.productId,
      variantSku: item.variantSku,
      quantity: item.quantity * direction,
      type,
      reason: `Order ${order.orderNumber} ${type}`,
      reference: order.orderNumber,
      req,
      session,
    });
  }
}
export async function changeOrderSalesCount(order, direction, session) {
  if (!session) {
    throw new Error("Order sales-count changes require a MongoDB transaction");
  }
  const quantities = new Map();
  for (const item of order.items) {
    const id = String(item.productId);
    quantities.set(id, (quantities.get(id) ?? 0) + item.quantity * direction);
  }
  for (const [productId, quantity] of quantities) {
    const filter = { _id: productId };
    if (quantity < 0) {
      filter.soldCount = { $gte: Math.abs(quantity) };
    }
    const result = await Product.updateOne(filter, { $inc: { soldCount: quantity } }, { session });
    if (result.modifiedCount !== 1) {
      throw AppError.conflict("Product sales count could not be updated consistently");
    }
  }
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
