import { Router } from "express";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { crudRouter } from "../lib/crud.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { AppError } from "../lib/AppError.js";
import { logActivity } from "../lib/activity.js";
import { emitOrderStatus, emitPublic, emitToPermission, emitToUser } from "../lib/realtime.js";
import { storeMany } from "../lib/upload.js";
import {
  requireAuth,
  requireAdmin,
  requirePermission,
  optionalAuth,
  hasPermission,
} from "../middleware/auth.js";
import { reviewRateLimiter } from "../middleware/security.js";
import { validate } from "../middleware/validate.js";
import { adjustStock, assertStock } from "../services/inventory.js";
import {
  computeTotals,
  evaluateCoupon,
  mergeGuestCart,
  resolveLines,
  sanitizeSessionId,
} from "../services/cart.js";
import {
  Cart,
  Coupon,
  Order,
  Payment,
  ReturnRequest,
  Review,
  Shipment,
  ShippingMethod,
  Wishlist,
} from "../models/commerce.js";
import { Product } from "../models/catalog.js";
import { sendTemplatedMail } from "../lib/mailer.js";
import { issueProviderRefund } from "../services/payment.js";
import { inTransaction } from "../services/transaction.js";
import { assertOrderTransition } from "../services/order-lifecycle.js";
import { roundMoney } from "../lib/utils.js";
const admin = [requireAuth, requireAdmin];
function sessionId(req) {
  return sanitizeSessionId(req.get?.("x-session-id") ?? req.body?.sessionId ?? "");
}
function emitCartUpdated(cart, totals) {
  if (cart?.userId) {
    emitToUser(String(cart.userId), "cart:updated", {
      itemCount: cart.items?.length ?? 0,
      total: totals?.total ?? 0,
    });
  }
}
async function currentCart(req) {
  const userId = req.user?.id ?? null;
  const sid = sessionId(req);
  if (userId && sid && sid !== "anonymous") {
    await mergeGuestCart(userId, sid);
  }
  let cart = await Cart.findOne(userId ? { userId } : { userId: null, sessionId: sid });
  if (!cart) {
    cart = await Cart.create({ userId, sessionId: userId ? "" : sid, items: [] });
  }
  return cart;
}
async function cartSummary(cart, req) {
  const lines = await resolveLines(
    cart.items.map((item) => ({
      _id: String(item._id),
      productId: String(item.productId),
      variantSku: item.variantSku,
      quantity: item.quantity,
      size: item.size,
      color: item.color,
    })),
  );
  const customerEmail = req.user?.email ?? "";
  const orderCount = customerEmail
    ? await Order.countDocuments({
        status: { $ne: "Cancelled" },
        ...(req.user
          ? { $or: [{ userId: req.user.id }, { "customer.email": customerEmail }] }
          : { "customer.email": customerEmail }),
      })
    : 1;
  const computeInput = {
    lines,
    userId: cart.userId ? String(cart.userId) : null,
    customerEmail,
    orderCount,
  };
  let totals;
  try {
    totals = await computeTotals({
      ...computeInput,
      code: cart.couponCode || undefined,
    });
  } catch (error) {
    if (cart.couponCode && error instanceof AppError && error.statusCode === 400) {
      cart.couponCode = "";
      await cart.save();
      totals = await computeTotals(computeInput);
    } else {
      throw error;
    }
  }
  return { lines, totals };
}
/* ---------------------------------- Cart ---------------------------------- */
export const cartRouter = Router();
cartRouter.get("/", optionalAuth, async (req, res) => {
  const cart = await currentCart(req);
  const { lines, totals } = await cartSummary(cart, req);
  ok(res, req, { id: String(cart._id), sessionId: cart.sessionId, items: lines, ...totals });
});
cartRouter.post(
  "/items",
  optionalAuth,
  validate({
    body: z.object({
      productId: z.string().min(1),
      variantSku: z.string().default(""),
      size: z.string().default(""),
      color: z.string().default(""),
      quantity: z.number().int().min(1).max(99).default(1),
      sessionId: z.string().optional(),
    }),
  }),
  async (req, res) => {
    const cart = await currentCart(req);
    await assertStock(req.body.productId, req.body.variantSku, req.body.quantity);
    const existing = cart.items.find(
      (item) =>
        String(item.productId) === req.body.productId && item.variantSku === req.body.variantSku,
    );
    if (existing) {
      existing.quantity += req.body.quantity;
      await assertStock(req.body.productId, req.body.variantSku, existing.quantity);
    } else {
      cart.items.push({
        productId: req.body.productId,
        variantSku: req.body.variantSku,
        size: req.body.size,
        color: req.body.color,
        quantity: req.body.quantity,
      });
    }
    await cart.save();
    const { lines, totals } = await cartSummary(cart, req);
    emitCartUpdated(cart, totals);
    ok(res, req, { items: lines, ...totals }, "Added to cart", 201);
  },
);
cartRouter.patch(
  "/items/:itemId",
  optionalAuth,
  validate({
    body: z.object({
      quantity: z.number().int().min(1).max(99).default(1),
      variantSku: z.string().optional(),
      size: z.string().optional(),
      color: z.string().optional(),
      sessionId: z.string().optional(),
    }),
  }),
  async (req, res) => {
    const cart = await currentCart(req);
    const item = cart.items.id(req.params.itemId);
    if (!item) {
      throw AppError.notFound("Cart item not found");
    }
    const sku = req.body.variantSku ?? item.variantSku;
    await assertStock(String(item.productId), sku, req.body.quantity);
    item.quantity = req.body.quantity;
    if (req.body.variantSku !== undefined) {
      item.variantSku = req.body.variantSku;
    }
    if (req.body.size !== undefined) {
      item.size = req.body.size;
    }
    if (req.body.color !== undefined) {
      item.color = req.body.color;
    }
    await cart.save();
    const { lines, totals } = await cartSummary(cart, req);
    emitCartUpdated(cart, totals);
    ok(res, req, { items: lines, ...totals }, "Cart updated");
  },
);
cartRouter.delete("/items/:itemId", optionalAuth, async (req, res) => {
  const cart = await currentCart(req);
  const item = cart.items.id(req.params.itemId);
  if (!item) {
    throw AppError.notFound("Cart item not found");
  }
  item.deleteOne();
  await cart.save();
  const { lines, totals } = await cartSummary(cart, req);
  emitCartUpdated(cart, totals);
  ok(res, req, { items: lines, ...totals }, "Removed from cart");
});
cartRouter.delete("/", optionalAuth, async (req, res) => {
  const cart = await currentCart(req);
  cart.items = [];
  cart.couponCode = "";
  await cart.save();
  emitCartUpdated(cart, { total: 0 });
  ok(res, req, { items: [], subtotal: 0, total: 0 }, "Cart cleared");
});
cartRouter.post(
  "/coupon",
  optionalAuth,
  validate({
    body: z.object({
      code: z.string().trim().min(2, "Enter a valid coupon code"),
      sessionId: z.string().optional(),
    }),
  }),
  async (req, res) => {
    const cart = await currentCart(req);
    const lines = await resolveLines(
      cart.items.map((item) => ({
        _id: String(item._id),
        productId: String(item.productId),
        variantSku: item.variantSku,
        quantity: item.quantity,
        size: item.size,
        color: item.color,
      })),
    );
    const customerEmail = req.user?.email ?? "";
    const orderCount = customerEmail
      ? await Order.countDocuments({
          status: { $ne: "Cancelled" },
          ...(req.user
            ? { $or: [{ userId: req.user.id }, { "customer.email": customerEmail }] }
            : { "customer.email": customerEmail }),
        })
      : 1;
    const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    await evaluateCoupon(
      req.body.code,
      cart.userId ? String(cart.userId) : null,
      subtotal,
      lines,
      orderCount,
      { customerEmail },
    );
    cart.couponCode = req.body.code.trim().toUpperCase();
    await cart.save();
    const { lines: freshLines, totals } = await cartSummary(cart, req);
    emitCartUpdated(cart, totals);
    ok(res, req, { items: freshLines, ...totals }, "Coupon applied");
  },
);
cartRouter.delete("/coupon", optionalAuth, async (req, res) => {
  const cart = await currentCart(req);
  cart.couponCode = "";
  await cart.save();
  const { lines, totals } = await cartSummary(cart, req);
  emitCartUpdated(cart, totals);
  ok(res, req, { items: lines, ...totals }, "Coupon removed");
});
/* -------------------------------- Wishlist -------------------------------- */
export const wishlistRouter = Router();
wishlistRouter.use(requireAuth);
wishlistRouter.get("/", async (req, res) => {
  let wishlist = await Wishlist.findOne({ userId: req.user?.id })
    .populate("items.productId")
    .lean();
  if (!wishlist) {
    wishlist = await Wishlist.create({ userId: req.user?.id, items: [] });
  }
  ok(res, req, wishlist.items);
});
wishlistRouter.post(
  "/",
  validate({
    body: z.object({ productId: z.string().min(1), variantSku: z.string().default("") }),
  }),
  async (req, res) => {
    let wishlist = await Wishlist.findOne({ userId: req.user?.id });
    if (!wishlist) {
      wishlist = await Wishlist.create({ userId: req.user?.id, items: [] });
    }
    const exists = wishlist.items.some(
      (item) =>
        String(item.productId) === req.body.productId && item.variantSku === req.body.variantSku,
    );
    if (!exists) {
      wishlist.items.push({ productId: req.body.productId, variantSku: req.body.variantSku });
      await wishlist.save();
    }
    ok(res, req, wishlist.items, "Added to wishlist", 201);
  },
);
wishlistRouter.delete("/:productId", async (req, res) => {
  const wishlist = await Wishlist.findOne({ userId: req.user?.id });
  if (!wishlist) {
    throw AppError.notFound("Wishlist not found");
  }
  wishlist.items = wishlist.items.filter((item) => String(item.productId) !== req.params.productId);
  await wishlist.save();
  ok(res, req, wishlist.items, "Removed from wishlist");
});
wishlistRouter.post("/:productId/move-to-cart", async (req, res) => {
  const product = await Product.findById(req.params.productId);
  if (!product) {
    throw AppError.notFound("Product not found");
  }
  const cart = await currentCart(req);
  const exists = cart.items.some((item) => String(item.productId) === req.params.productId);
  if (!exists) {
    cart.items.push({ productId: product._id, variantSku: "", quantity: 1 });
    await cart.save();
  }
  const wishlist = await Wishlist.findOne({ userId: req.user?.id });
  if (wishlist) {
    wishlist.items = wishlist.items.filter(
      (item) => String(item.productId) !== req.params.productId,
    );
    await wishlist.save();
  }
  ok(res, req, { moved: true }, "Moved to cart");
});
/* --------------------------------- Coupons -------------------------------- */
export const couponRouter = Router();
couponRouter.post(
  "/validate",
  optionalAuth,
  validate({
    body: z.object({
      code: z.string().min(2),
      items: z
        .array(
          z.object({
            productId: z.string(),
            variantSku: z.string().default(""),
            quantity: z.number().int().min(1),
          }),
        )
        .min(1),
    }),
  }),
  async (req, res) => {
    const lines = await resolveLines(req.body.items);
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const customerEmail = req.user?.email ?? "";
    const orderCount = customerEmail
      ? await Order.countDocuments({
          status: { $ne: "Cancelled" },
          ...(req.user
            ? { $or: [{ userId: req.user.id }, { "customer.email": customerEmail }] }
            : { "customer.email": customerEmail }),
        })
      : 1;
    const result = await evaluateCoupon(
      req.body.code,
      req.user?.id ?? null,
      subtotal,
      lines,
      orderCount,
      { customerEmail },
    );
    ok(res, req, {
      code: result.coupon.code,
      discount: result.discount,
      freeShipping: result.freeShipping,
    });
  },
);
const couponCodeField = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(
    /^[A-Za-z0-9_-]+$/,
    "Coupon code may only contain letters, numbers, hyphens, and underscores",
  )
  .transform((v) => v.toUpperCase());
const couponDescriptionField = z.string().trim().max(300);
const couponValueField = z.coerce
  .number()
  .finite()
  .positive("Discount value must be greater than 0");
const couponExpiresAtField = z.preprocess(
  (v) => (v === "" ? null : v),
  z.union([z.string().min(1), z.date()]).nullable(),
);

const couponUpdateSchema = z
  .object({
    code: couponCodeField,
    description: couponDescriptionField,
    type: z.enum(["fixed", "percent"]),
    value: couponValueField,
    minCartAmount: z.coerce.number().finite().min(0),
    maxDiscount: z.coerce.number().finite().min(0),
    usageLimit: z.coerce.number().int().min(0),
    perCustomerLimit: z.coerce.number().int().min(0),
    expiresAt: couponExpiresAtField,
    firstOrderOnly: z.boolean(),
    freeShipping: z.boolean(),
    isActive: z.boolean(),
    productIds: z.array(z.string()),
    categoryIds: z.array(z.string()),
    customerIds: z.array(z.string()),
  })
  .partial();

const couponCreateSchema = z.object({
  code: couponCodeField,
  description: couponDescriptionField.optional().default(""),
  type: z.enum(["fixed", "percent"]).default("percent"),
  value: couponValueField,
  minCartAmount: z.coerce.number().finite().min(0).default(0),
  maxDiscount: z.coerce.number().finite().min(0).default(0),
  usageLimit: z.coerce.number().int().min(0).default(0),
  perCustomerLimit: z.coerce.number().int().min(0).default(0),
  expiresAt: couponExpiresAtField.optional().default(null),
  firstOrderOnly: z.boolean().optional().default(false),
  freeShipping: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  productIds: z.array(z.string()).optional(),
  categoryIds: z.array(z.string()).optional(),
  customerIds: z.array(z.string()).optional(),
});

function assertValidCouponRules(type, value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    throw AppError.badRequest("Coupon value must be greater than 0");
  }
  if (type === "percent" && numericValue > 100) {
    throw AppError.badRequest("Percentage coupon value must be between 1 and 100");
  }
}

couponRouter.use(requireAuth, requireAdmin);
couponRouter.use(
  "/",
  crudRouter({
    model: Coupon,
    module: "coupons",
    middleware: [],
    createSchema: couponCreateSchema,
    updateSchema: couponUpdateSchema,
    beforeCreate: (data) => {
      assertValidCouponRules(data.type, data.value);
      return { ...data, code: String(data.code).toUpperCase() };
    },
    beforeUpdate: async (data, req) => {
      const existing = await Coupon.findById(req.params.id).lean();
      if (!existing) {
        throw AppError.notFound("Resource not found");
      }
      assertValidCouponRules(data.type ?? existing.type, data.value ?? existing.value);
      return data.code ? { ...data, code: String(data.code).toUpperCase() } : data;
    },
    afterChange: (_action, item) => {
      emitPublic("coupon:updated", { code: item?.code ?? "" });
    },
    searchFields: ["code", "description"],
  }),
);
/* --------------------------------- Reviews -------------------------------- */
function stripControlChars(input) {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 9 || code === 10 || code === 13) {
      out += input[i];
    }
  }
  return out;
}

function sanitizePlainText(value) {
  const withoutTags = String(value ?? "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, "");
  return stripControlChars(withoutTags).replace(/\s+/g, " ").trim();
}

function toPublicReview(doc) {
  const item = typeof doc?.toObject === "function" ? doc.toObject() : doc;
  const prod = item?.productId;
  const serializedProduct =
    prod && typeof prod === "object" && prod._id
      ? {
          _id: String(prod._id),
          name: prod.name ?? "",
          images: Array.isArray(prod.images) ? prod.images : [],
          slug: prod.slug ?? "",
        }
      : prod
        ? String(prod)
        : null;
  return {
    _id: String(item._id),
    productId: serializedProduct,
    name: item.name,
    rating: Number(item.rating ?? 5),
    title: item.title ?? "",
    comment: item.comment ?? "",
    images: Array.isArray(item.images) ? item.images : [],
    isVerifiedPurchase: Boolean(item.isVerifiedPurchase),
    status: item.status,
    createdAt: item.createdAt,
  };
}

async function recalculateProductRating(productId) {
  if (!productId) return;
  const approved = await Review.find({ productId, status: "approved" }).lean();
  const average = approved.length
    ? Math.round((approved.reduce((sum, entry) => sum + entry.rating, 0) / approved.length) * 10) /
      10
    : 0;
  await Product.findByIdAndUpdate(productId, {
    ratingAverage: average,
    reviewCount: approved.length,
  });
}

export const reviewRouter = Router();
reviewRouter.get("/", optionalAuth, async (req, res) => {
  const query = req.query;
  const filter = {};
  if (query.productId) {
    const pid = String(query.productId);
    if (!isValidObjectId(pid)) {
      throw AppError.badRequest("Invalid productId");
    }
    filter.productId = pid;
  }
  const isAdmin = ["admin", "staff", "manager", "superadmin", "viewer"].includes(
    req.user?.role ?? "",
  );
  if (isAdmin && query.status) {
    filter.status = query.status;
  } else if (!isAdmin) {
    filter.status = "approved";
  }
  const pagination = paginationFrom(req);
  let dbQuery = Review.find(filter)
    .populate("productId", "name images slug")
    .sort(pagination.sort)
    .skip(pagination.skip)
    .limit(pagination.limit);
  if (!isAdmin) {
    dbQuery = dbQuery.select("-email -userId");
  }
  const [items, total] = await Promise.all([dbQuery.lean(), Review.countDocuments(filter)]);
  okList(res, req, items, total, pagination);
});
reviewRouter.post(
  "/",
  reviewRateLimiter,
  optionalAuth,
  validate({
    body: z.object({
      productId: z
        .string()
        .trim()
        .optional()
        .nullable()
        .refine((val) => !val || isValidObjectId(val), "Invalid productId"),
      name: z
        .string()
        .transform(sanitizePlainText)
        .pipe(z.string().min(2, "Name must be at least 2 characters").max(80)),
      email: z.preprocess(
        (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
        z.email().optional(),
      ),
      rating: z.number().int().min(1).max(5),
      title: z.string().default("").transform(sanitizePlainText).pipe(z.string().max(120)),
      comment: z
        .string()
        .transform(sanitizePlainText)
        .pipe(z.string().min(5, "Review must be at least 5 characters").max(1000)),
      images: z.array(z.string()).max(4).default([]),
    }),
  }),
  async (req, res) => {
    const productId = req.body.productId ? String(req.body.productId).trim() : null;
    if (productId) {
      const productExists = await Product.exists({ _id: productId });
      if (!productExists) {
        throw AppError.notFound("Product not found");
      }
    }
    const purchased = req.user
      ? await Order.exists(
          productId
            ? { userId: req.user.id, "items.productId": productId, status: { $ne: "Cancelled" } }
            : { userId: req.user.id, status: { $ne: "Cancelled" } },
        )
      : null;
    const item = await Review.create({
      productId,
      userId: req.user?.id ?? null,
      name: req.body.name,
      email: req.user?.email ?? req.body.email ?? "",
      rating: req.body.rating,
      title: req.body.title,
      comment: req.body.comment,
      images: await storeMany(req.body.images, "review"),
      isVerifiedPurchase: Boolean(purchased),
      status: "pending",
    });
    emitToPermission("reviews:view", "review:created", {
      reviewId: String(item._id),
      productId: item.productId ? String(item.productId) : null,
      rating: item.rating,
      status: item.status,
      name: item.name,
    });
    ok(res, req, toPublicReview(item), "Review submitted for approval", 201);
  },
);
reviewRouter.patch(
  "/:id",
  ...admin,
  requirePermission("reviews", "update"),
  validate({
    body: z.object({
      status: z.enum(["approved", "rejected"]),
      comment: z.string().transform(sanitizePlainText).pipe(z.string().min(5).max(1000)).optional(),
    }),
  }),
  async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      throw AppError.badRequest("Invalid review ID");
    }
    const update = {
      status: req.body.status,
      ...(req.body.comment !== undefined ? { comment: req.body.comment } : {}),
    };
    const review = await Review.findByIdAndUpdate(req.params.id, update, {
      returnDocument: "after",
    });
    if (!review) {
      throw AppError.notFound("Review not found");
    }
    await recalculateProductRating(review.productId);
    if (review.status === "approved") {
      const populated = await Review.findById(review._id)
        .populate("productId", "name images slug")
        .select("-email -userId")
        .lean();
      emitPublic("review:published", toPublicReview(populated ?? review));
    } else if (review.status === "rejected") {
      emitPublic("review:removed", { reviewId: String(review._id) });
    }
    ok(res, req, review, "Review updated");
  },
);
reviewRouter.delete("/:id", ...admin, requirePermission("reviews", "delete"), async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    throw AppError.badRequest("Invalid review ID");
  }
  const deleted = await Review.findByIdAndDelete(req.params.id);
  if (deleted?.productId) {
    await recalculateProductRating(deleted.productId);
  }
  emitPublic("review:removed", { reviewId: String(req.params.id) });
  ok(res, req, { id: req.params.id }, "Review deleted");
});
/* --------------------------------- Returns -------------------------------- */
export const returnRouter = Router();
returnRouter.use(requireAuth);
function withinReturnWindow(order) {
  return Boolean(
    order.deliveredAt &&
    ["Delivered", "Return Requested"].includes(order.status) &&
    Date.now() <= new Date(order.deliveredAt).getTime() + 7 * 24 * 60 * 60 * 1000,
  );
}
returnRouter.get("/", async (req, res) => {
  if (req.query.all === "true" && !hasPermission(req.user, "returns", "view")) {
    throw AppError.forbidden("Missing returns:view permission");
  }
  const adminView = req.query.all === "true";
  const filter = adminView ? {} : { userId: req.user?.id };
  if (req.query.status) {
    filter.status = req.query.status;
  }
  const pagination = paginationFrom(req);
  const [items, total] = await Promise.all([
    ReturnRequest.find(filter)
      .populate("orderId", "orderNumber")
      .populate("productId", "name images")
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    ReturnRequest.countDocuments(filter),
  ]);
  okList(res, req, items, total, pagination);
});
returnRouter.post(
  "/",
  validate({
    body: z.object({
      orderId: z.string().min(1),
      orderItemId: z.string().min(1),
      reason: z.string().min(3),
      description: z.string().default(""),
      images: z.array(z.string()).default([]),
      type: z.enum(["return", "exchange"]).default("return"),
    }),
  }),
  async (req, res) => {
    const preview = await Order.findOne({
      _id: req.body.orderId,
      userId: req.user?.id,
    })
      .select("status deliveredAt items")
      .lean();
    if (!preview) {
      throw AppError.notFound("Order not found");
    }
    if (!withinReturnWindow(preview)) {
      throw AppError.conflict("This order is outside the 7-day return window");
    }
    const previewItem = preview.items.find((item) => String(item._id) === req.body.orderItemId);
    if (!previewItem) {
      throw AppError.notFound("Ordered item not found");
    }
    if (previewItem.returnStatus) {
      throw AppError.conflict("A return has already been requested for this item");
    }
    const images = await storeMany(req.body.images, "return");
    const request = await inTransaction(async (session) => {
      const order = await Order.findOne({
        _id: req.body.orderId,
        userId: req.user?.id,
      }).session(session);
      if (!order) {
        throw AppError.notFound("Order not found");
      }
      if (!withinReturnWindow(order)) {
        throw AppError.conflict("This order is outside the 7-day return window");
      }
      const item = order.items.id(req.body.orderItemId);
      if (!item) {
        throw AppError.notFound("Ordered item not found");
      }
      if (item.returnStatus) {
        throw AppError.conflict("A return has already been requested for this item");
      }
      assertOrderTransition(order.status, "Return Requested");
      item.returnStatus = "requested";
      if (order.status === "Delivered") {
        order.status = "Return Requested";
      }
      order.timeline.push({
        status: "Return Requested",
        note: req.body.reason,
        by: req.user?.name,
      });
      const [created] = await ReturnRequest.create(
        [
          {
            ...req.body,
            userId: req.user?.id,
            productId: item.productId,
            images,
            refundAmount: item.total,
          },
        ],
        { session },
      );
      await order.save({ session });
      return created;
    });
    emitToPermission("returns:view", "return:created", {
      returnId: String(request._id),
      orderId: String(request.orderId),
      orderNumber: request.orderNumber,
      status: request.status,
    });
    const updatedOrder = await Order.findById(request.orderId).lean();
    emitOrderStatus(updatedOrder);
    ok(res, req, request, "Return request submitted", 201);
  },
);
returnRouter.patch(
  "/:id",
  requirePermission("returns", "update"),
  validate({
    body: z.object({
      status: z.enum(["approved", "rejected", "received", "inspected", "refunded", "replaced"]),
      note: z.string().default(""),
    }),
  }),
  async (req, res) => {
    const transitions = {
      requested: ["approved", "rejected"],
      approved: ["received", "rejected"],
      received: ["inspected", "rejected"],
      inspected: ["refunded", "replaced"],
    };
    if (req.body.status === "refunded") {
      const prepared = await inTransaction(async (session) => {
        const request = await ReturnRequest.findById(req.params.id).session(session);
        if (!request) {
          throw AppError.notFound("Return request not found");
        }
        if (request.status !== "inspected" || request.type !== "return") {
          throw AppError.conflict("Only inspected return requests can be refunded");
        }
        const order = await Order.findById(request.orderId).session(session);
        const item = order?.items.id(request.orderItemId);
        if (!order || !item) {
          throw AppError.notFound("Return order item not found");
        }
        const payment = await Payment.findOne({ orderId: order._id })
          .sort({ createdAt: -1 })
          .session(session);
        if (!payment) {
          throw AppError.notFound("Payment transaction not found");
        }
        const manualPayment = ["cod", "bank-transfer"].includes(payment.provider);
        if (
          (!manualPayment && payment.status !== "captured") ||
          (manualPayment && order.status !== "Delivered" && order.status !== "Return Requested")
        ) {
          throw AppError.conflict(
            "Only captured payments or delivered cash orders can be refunded",
          );
        }
        const amount = Number(item.total);
        const reservedRefunds = payment.refunds
          .filter((refund) => refund.status !== "failed")
          .reduce((sum, refund) => sum + Number(refund.amount), 0);
        if (
          !Number.isFinite(amount) ||
          amount <= 0 ||
          amount > Number(payment.amount) - reservedRefunds + 0.001
        ) {
          throw AppError.badRequest("Return refund exceeds the remaining captured amount");
        }
        const attempt = request.refundAttempts + 1;
        const idempotencyKey = `return-${String(request._id)}-${attempt}`;
        payment.refunds.push({
          amount,
          reason: request.reason,
          status: "pending",
          returnRequestId: String(request._id),
          attempt,
          idempotencyKey,
        });
        request.status = "refund-pending";
        request.refundAmount = amount;
        request.refundAttempts = attempt;
        request.reviewedBy = req.user?.name ?? "admin";
        request.history.push({
          status: "refund-pending",
          note: req.body.note,
          by: req.user?.name,
        });
        item.returnStatus = "refund-pending";
        await Promise.all([
          payment.save({ session }),
          request.save({ session }),
          order.save({ session }),
        ]);
        return { request, order, payment, amount, attempt, idempotencyKey };
      });
      const providerRefund = await issueProviderRefund(
        prepared.payment,
        prepared.amount,
        prepared.request.reason,
        { idempotencyKey: prepared.idempotencyKey },
      );
      const completed = await inTransaction(async (session) => {
        const request = await ReturnRequest.findById(prepared.request._id).session(session);
        const order = await Order.findById(prepared.order._id).session(session);
        const item = order?.items.id(prepared.request.orderItemId);
        const payment = await Payment.findById(prepared.payment._id).session(session);
        if (!request || !order || !item || !payment) {
          throw AppError.conflict("Return refund could not be reconciled");
        }
        const refund = payment.refunds.find(
          (entry) => entry.idempotencyKey === prepared.idempotencyKey,
        );
        if (!refund) {
          throw AppError.conflict("Return refund could not be reconciled");
        }
        refund.status = providerRefund.status;
        refund.reference = providerRefund.reference;
        request.status =
          providerRefund.status === "processed"
            ? "refunded"
            : providerRefund.status === "pending"
              ? "refund-pending"
              : "inspected";
        item.returnStatus = request.status;
        request.history.push({
          status: request.status,
          note:
            providerRefund.status === "failed" ? `Refund failed: ${req.body.note}` : req.body.note,
          by: req.user?.name,
        });
        const processedRefunds = payment.refunds
          .filter((entry) => entry.status === "processed")
          .reduce((sum, entry) => sum + Number(entry.amount), 0);
        if (processedRefunds >= Number(payment.amount) - 0.001) {
          payment.status = "refunded";
          order.paymentStatus = "refunded";
          assertOrderTransition(order.status, "Refunded");
          order.status = "Refunded";
          order.timeline.push({ status: "Refunded", note: request.reason, by: req.user?.name });
        } else if (processedRefunds > 0) {
          order.paymentStatus = "partially-refunded";
        }
        await Promise.all([
          payment.save({ session }),
          request.save({ session }),
          order.save({ session }),
        ]);
        return { request, order, refund };
      });
      if (providerRefund.status === "failed") {
        throw new AppError("Payment provider did not process the refund", 502, {
          code: "REFUND_PROVIDER_FAILED",
        });
      }
      if (providerRefund.status === "processed") {
        await sendTemplatedMail(
          "refund",
          completed.order.customer.email,
          {
            name: completed.order.customer.name,
            orderNumber: completed.order.orderNumber,
            status: "refunded",
            total: prepared.amount,
          },
          completed.order.orderNumber,
        );
      }
      emitOrderStatus(completed.order);
      await logActivity(req, {
        action: "return-refund",
        module: "returns",
        entityId: String(prepared.request._id),
        details: { amount: prepared.amount, status: providerRefund.status },
      });
      ok(res, req, completed.request, "Return refund processed");
      return;
    }
    const updated = await inTransaction(async (session) => {
      const request = await ReturnRequest.findById(req.params.id).session(session);
      if (!request) {
        throw AppError.notFound("Return request not found");
      }
      if (request.status === req.body.status) {
        return { request, unchanged: true };
      }
      if (!transitions[request.status]?.includes(req.body.status)) {
        throw AppError.conflict("Return status transition is not allowed");
      }
      const order = await Order.findById(request.orderId).session(session);
      const item = order?.items.id(request.orderItemId);
      if (!order || !item) {
        throw AppError.notFound("Return order item not found");
      }
      request.status = req.body.status;
      request.reviewedBy = req.user?.name ?? "admin";
      request.history.push({ status: req.body.status, note: req.body.note, by: req.user?.name });
      item.returnStatus = req.body.status;
      if (
        ["inspected", "replaced"].includes(req.body.status) &&
        request.type === "return" &&
        !request.restocked
      ) {
        await adjustStock({
          productId: request.productId ?? item.productId,
          variantSku: item.variantSku ?? "",
          quantity: item.quantity,
          type: "return",
          reason: `Return request ${String(request._id)}`,
          req,
          session,
        });
        const salesUpdate = await Product.updateOne(
          { _id: item.productId, soldCount: { $gte: item.quantity } },
          { $inc: { soldCount: -item.quantity } },
          { session },
        );
        if (salesUpdate.modifiedCount !== 1) {
          throw AppError.conflict(
            "Returned product sales count could not be restored consistently",
          );
        }
        request.restocked = true;
        order.timeline.push({
          status: "Restocked",
          note: `Return request ${String(request._id)}`,
          by: req.user?.name,
        });
      }
      await Promise.all([request.save({ session }), order.save({ session })]);
      return { request, unchanged: false };
    });
    if (updated.unchanged) {
      ok(res, req, updated.request, "Return request unchanged");
      return;
    }
    await logActivity(req, {
      action: "return-update",
      module: "returns",
      entityId: String(updated.request._id),
      details: { status: req.body.status },
    });
    ok(res, req, updated.request, "Return request updated");
  },
);
/* -------------------------------- Shipping -------------------------------- */
export const shippingRouter = Router();
shippingRouter.get("/methods", async (req, res) => {
  const pincode = String(req.query.pincode ?? "").trim();
  const state = String(req.query.state ?? "")
    .trim()
    .toLowerCase();
  const methods = await ShippingMethod.find({ isActive: true })
    .sort({ displayOrder: 1, price: 1 })
    .lean();
  const items =
    pincode || state
      ? methods.filter((method) => {
          const pincodes = method.pincodes ?? [];
          const locations = method.locations ?? [];
          if (pincodes.length === 0 && locations.length === 0) {
            return true;
          }
          return (
            (pincode && pincodes.includes(pincode)) ||
            (state && locations.some((location) => String(location).trim().toLowerCase() === state))
          );
        })
      : methods;
  ok(res, req, items);
});
shippingRouter.use(
  "/methods",
  requireAuth,
  requireAdmin,
  crudRouter({
    model: ShippingMethod,
    module: "shipping",
    middleware: [],
    searchFields: ["name", "description"],
  }),
);
shippingRouter.get(
  "/shipments",
  ...admin,
  requirePermission("shipping", "view"),
  async (req, res) => {
    const pagination = paginationFrom(req);
    const [items, total] = await Promise.all([
      Shipment.find()
        .populate("orderId", "orderNumber customer")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Shipment.countDocuments(),
    ]);
    okList(res, req, items, total, pagination);
  },
);
shippingRouter.post(
  "/shipments",
  ...admin,
  requirePermission("shipping", "create"),
  validate({
    body: z.object({
      orderId: z.string().min(1),
      shippingMethodId: z.string().optional(),
      courierName: z.string().default(""),
      trackingNumber: z.string().default(""),
      trackingUrl: z.string().default(""),
      status: z
        .enum(["ready", "shipped", "in-transit", "out-for-delivery", "delivered", "failed"])
        .default("ready"),
    }),
  }),
  async (req, res) => {
    const prepared = await inTransaction(async (session) => {
      const order = await Order.findById(req.body.orderId).session(session);
      if (!order) {
        throw AppError.notFound("Order not found");
      }
      const nextStatus = {
        shipped: "Shipped",
        "in-transit": "Shipped",
        "out-for-delivery": "Out for Delivery",
        delivered: "Delivered",
      }[req.body.status];
      if (nextStatus) {
        assertOrderTransition(order.status, nextStatus);
        if (order.status !== nextStatus) {
          order.status = nextStatus;
          order.timeline.push({
            status: nextStatus,
            note: `${req.body.courierName} ${req.body.trackingNumber}`.trim(),
            by: req.user?.name,
          });
        }
        if (nextStatus === "Delivered") {
          order.deliveredAt ??= new Date();
        }
      }
      order.courierName = req.body.courierName;
      order.trackingNumber = req.body.trackingNumber;
      order.trackingUrl = req.body.trackingUrl;
      const [shipment] = await Shipment.create(
        [{ ...req.body, events: [{ status: req.body.status }] }],
        { session },
      );
      await order.save({ session });
      return { shipment, order };
    });
    if (["shipped", "in-transit"].includes(req.body.status)) {
      await sendTemplatedMail(
        "shipping",
        prepared.order.customer.email,
        {
          name: prepared.order.customer.name,
          orderNumber: prepared.order.orderNumber,
          courier: req.body.courierName,
          trackingNumber: req.body.trackingNumber,
          trackingUrl: req.body.trackingUrl,
        },
        prepared.order.orderNumber,
      );
    }
    emitOrderStatus(prepared.order);
    ok(res, req, prepared.shipment, "Shipment created", 201);
  },
);
shippingRouter.patch(
  "/shipments/:id",
  ...admin,
  requirePermission("shipping", "update"),
  validate({
    body: z.object({
      status: z
        .enum(["ready", "shipped", "in-transit", "out-for-delivery", "delivered", "failed"])
        .optional(),
      courierName: z.string().optional(),
      trackingNumber: z.string().optional(),
      trackingUrl: z.string().optional(),
      note: z.string().default(""),
    }),
  }),
  async (req, res) => {
    const prepared = await inTransaction(async (session) => {
      const shipment = await Shipment.findById(req.params.id).session(session);
      if (!shipment) {
        throw AppError.notFound("Shipment not found");
      }
      const order = await Order.findById(shipment.orderId).session(session);
      if (!order) {
        throw AppError.notFound("Order not found");
      }
      if (req.body.status) {
        shipment.status = req.body.status;
        shipment.events.push({ status: req.body.status, note: req.body.note });
        const nextStatus = {
          shipped: "Shipped",
          "in-transit": "Shipped",
          "out-for-delivery": "Out for Delivery",
          delivered: "Delivered",
        }[req.body.status];
        if (nextStatus) {
          assertOrderTransition(order.status, nextStatus);
          if (order.status !== nextStatus) {
            order.status = nextStatus;
            order.timeline.push({
              status: nextStatus,
              note: req.body.note || `Via ${shipment.courierName || "courier"}`,
              by: req.user?.name,
            });
          }
          if (nextStatus === "Delivered") {
            order.deliveredAt ??= new Date();
          }
        }
      }
      for (const key of ["courierName", "trackingNumber", "trackingUrl"]) {
        if (req.body[key] !== undefined) {
          shipment[key] = req.body[key];
          order[key] = req.body[key];
        }
      }
      await Promise.all([shipment.save({ session }), order.save({ session })]);
      return { shipment, order };
    });
    const { shipment, order } = prepared;
    if (req.body.status === "delivered") {
      const storefrontUrl = process.env.APP_URL ?? "http://localhost:3000";
      if (order) {
        await sendTemplatedMail(
          "delivery",
          order.customer.email,
          {
            name: order.customer.name,
            orderNumber: order.orderNumber,
            reviewUrl: `${storefrontUrl}/account/orders/${String(order._id)}#reviews`,
          },
          order.orderNumber,
        );
        const firstItem = order.items?.[0];
        if (firstItem) {
          await sendTemplatedMail(
            "review_reminder",
            order.customer.email,
            {
              name: order.customer.name,
              orderNumber: order.orderNumber,
              productName: firstItem.name,
              reviewUrl: `${storefrontUrl}/account/orders/${String(order._id)}#reviews`,
            },
            order.orderNumber,
          );
        }
      }
    }
    emitOrderStatus(order);
    await logActivity(req, {
      action: "shipment-update",
      module: "shipping",
      entityId: String(shipment._id),
      details: { status: req.body.status },
    });
    ok(res, req, shipment, "Shipment updated");
  },
);
