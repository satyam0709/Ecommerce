import { Router } from "express";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { AppError } from "../lib/AppError.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { logActivity } from "../lib/activity.js";
import { slugify } from "../lib/utils.js";
import { storeMany } from "../lib/upload.js";
import { requireAuth, requireAdmin, requirePermission, optionalAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { Brand, Category, Product, SizeChart, StockMovement } from "../models/catalog.js";
import { adjustStock, assertStock } from "../services/inventory.js";
const admin = [requireAuth, requireAdmin];
function identifierFilter(identifier) {
  const value = String(identifier);
  return isValidObjectId(value) ? { $or: [{ _id: value }, { slug: value }] } : { slug: value };
}
/* ------------------------------- Categories ------------------------------ */
export const categoryRouter = Router();
const categorySchema = z
  .object({
    name: z.string().min(2),
    slug: z.string().optional(),
    description: z.string().optional(),
    image: z.string().optional(),
    banner: z.string().optional(),
    parentId: z.string().nullable().optional(),
    isActive: z.boolean().optional(),
    displayOrder: z.number().optional(),
    seo: z.object({ title: z.string().optional(), description: z.string().optional() }).optional(),
  })
  .passthrough();
categoryRouter.get("/", optionalAuth, async (req, res) => {
  const parent = req.query.parentId ?? "root";
  const filter = {};
  if (req.query.all === "true") {
    // no parent filter
  } else if (parent === "root") {
    filter.parentId = null;
  } else {
    filter.parentId = parent;
  }
  const isAdmin = ["admin", "staff", "manager", "superadmin"].includes(req.user?.role ?? "");
  if (isAdmin && req.query.isActive !== undefined) {
    filter.isActive = String(req.query.isActive) === "true";
  } else if (!isAdmin) {
    filter.isActive = true;
  }
  const items = await Category.find(filter).sort({ displayOrder: 1, name: 1 }).lean();
  okList(res, req, items, items.length, paginationFrom(req, { displayOrder: 1 }));
});
categoryRouter.get("/tree", async (req, res) => {
  const all = await Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean();
  const build = (parentId) =>
    all
      .filter((item) => String(item.parentId ?? "null") === String(parentId))
      .map((item) => ({ ...item, children: build(String(item._id)) }));
  ok(res, req, build(null));
});
categoryRouter.get("/:id", async (req, res) => {
  const item = await Category.findOne(identifierFilter(req.params.id)).lean();
  if (!item) {
    throw AppError.notFound("Category not found");
  }
  const children = await Category.find({ parentId: item._id, isActive: true })
    .sort({ displayOrder: 1 })
    .lean();
  ok(res, req, { ...item, children });
});
categoryRouter.get("/:id/products", async (req, res) => {
  const pagination = paginationFrom(req);
  const id = req.params.id;
  const filter = {
    $or: [{ categoryId: id }, { subcategoryId: id }],
    isActive: true,
  };
  const [items, total] = await Promise.all([
    Product.find(filter).sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).lean(),
    Product.countDocuments(filter),
  ]);
  okList(res, req, items, total, pagination);
});
categoryRouter.post(
  "/",
  ...admin,
  requirePermission("categories", "create"),
  validate({ body: categorySchema }),
  async (req, res) => {
    const data = { ...req.body, slug: req.body.slug || slugify(req.body.name) };
    data.image = (await storeMany([data.image], "category"))[0] ?? "";
    data.banner = (await storeMany([data.banner], "banner"))[0] ?? "";
    const item = await Category.create(data);
    await logActivity(req, {
      action: "create",
      module: "categories",
      entityId: String(item._id),
      details: { name: item.name },
    });
    ok(res, req, item, "Category created", 201);
  },
);
categoryRouter.patch(
  "/:id",
  ...admin,
  requirePermission("categories", "update"),
  validate({ body: categorySchema.partial() }),
  async (req, res) => {
    const data = { ...req.body };
    if (data.image?.startsWith("data:")) {
      data.image = (await storeMany([data.image], "category"))[0] ?? "";
    }
    if (data.banner?.startsWith("data:")) {
      data.banner = (await storeMany([data.banner], "banner"))[0] ?? "";
    }
    const item = await Category.findByIdAndUpdate(req.params.id, data, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!item) {
      throw AppError.notFound("Category not found");
    }
    ok(res, req, item, "Category updated");
  },
);
categoryRouter.delete(
  "/:id",
  ...admin,
  requirePermission("categories", "delete"),
  async (req, res) => {
    const children = await Category.countDocuments({ parentId: req.params.id });
    if (children > 0) {
      throw AppError.badRequest("Delete the subcategories first");
    }
    const products = await Product.countDocuments({
      $or: [{ categoryId: req.params.id }, { subcategoryId: req.params.id }],
    });
    if (products > 0) {
      throw AppError.badRequest("This category still has products assigned to it");
    }
    await Category.findByIdAndDelete(req.params.id);
    ok(res, req, { id: req.params.id }, "Category deleted");
  },
);
/* --------------------------------- Brands -------------------------------- */
export const brandRouter = Router();
const brandSchema = z
  .object({
    name: z.string().min(2),
    slug: z.string().optional(),
    logo: z.string().optional(),
    description: z.string().optional(),
    isActive: z.boolean().optional(),
    displayOrder: z.number().optional(),
    seo: z.object({ title: z.string().optional(), description: z.string().optional() }).optional(),
  })
  .passthrough();
brandRouter.get("/", optionalAuth, async (req, res) => {
  const filter = {};
  const isAdmin = ["admin", "staff", "manager", "superadmin"].includes(req.user?.role ?? "");
  if (isAdmin && req.query.isActive !== undefined) {
    filter.isActive = String(req.query.isActive) === "true";
  } else if (!isAdmin) {
    filter.isActive = true;
  }
  const pagination = paginationFrom(req, { displayOrder: 1 });
  const [items, total] = await Promise.all([
    Brand.find(filter).sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).lean(),
    Brand.countDocuments(filter),
  ]);
  okList(res, req, items, total, pagination);
});
brandRouter.get("/:id", async (req, res) => {
  const item = await Brand.findOne(identifierFilter(req.params.id)).lean();
  if (!item) {
    throw AppError.notFound("Brand not found");
  }
  ok(res, req, item);
});
brandRouter.post(
  "/",
  ...admin,
  requirePermission("brands", "create"),
  validate({ body: brandSchema }),
  async (req, res) => {
    const data = { ...req.body, slug: req.body.slug || slugify(req.body.name) };
    data.logo = (await storeMany([data.logo], "brand"))[0] ?? "";
    const item = await Brand.create(data);
    ok(res, req, item, "Brand created", 201);
  },
);
brandRouter.patch(
  "/:id",
  ...admin,
  requirePermission("brands", "update"),
  validate({ body: brandSchema.partial() }),
  async (req, res) => {
    const data = { ...req.body };
    if (data.logo?.startsWith("data:")) {
      data.logo = (await storeMany([data.logo], "brand"))[0] ?? "";
    }
    const item = await Brand.findByIdAndUpdate(req.params.id, data, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!item) {
      throw AppError.notFound("Brand not found");
    }
    ok(res, req, item, "Brand updated");
  },
);
brandRouter.delete("/:id", ...admin, requirePermission("brands", "delete"), async (req, res) => {
  const count = await Product.countDocuments({ brandId: req.params.id });
  if (count > 0) {
    throw AppError.badRequest("This brand still has products assigned to it");
  }
  await Brand.findByIdAndDelete(req.params.id);
  ok(res, req, { id: req.params.id }, "Brand deleted");
});
/* -------------------------------- Products -------------------------------- */
export const productRouter = Router();
const variantSchema = z
  .object({
    _id: z.string().optional(),
    size: z.string().default(""),
    color: z.string().default(""),
    sku: z.string().min(1),
    stock: z.number().min(0).default(0),
    price: z.number().min(0).default(0),
    images: z.array(z.string()).default([]),
    isEnabled: z.boolean().default(true),
  })
  .passthrough();
const productSchema = z
  .object({
    name: z.string().min(2),
    slug: z.string().optional(),
    sku: z.string().min(1),
    categoryId: z.string().nullable().optional(),
    subcategoryId: z.string().nullable().optional(),
    brandId: z.string().nullable().optional(),
    shortDescription: z.string().optional(),
    description: z.string().optional(),
    regularPrice: z.number().min(0),
    discountedPrice: z.number().min(0).optional(),
    images: z.array(z.string()).default([]),
    video: z.string().optional(),
    tags: z.array(z.string()).default([]),
    seo: z.object({ title: z.string().optional(), description: z.string().optional() }).optional(),
    isFeatured: z.boolean().optional(),
    isNewArrival: z.boolean().optional(),
    isBestSeller: z.boolean().optional(),
    isActive: z.boolean().optional(),
    status: z.enum(["draft", "published"]).optional(),
    hasVariants: z.boolean().optional(),
    variants: z.array(variantSchema).default([]),
    sizeChartId: z.string().nullable().optional(),
    taxClassId: z.string().nullable().optional(),
    hsnCode: z.string().optional(),
    stock: z.number().min(0).optional(),
    lowStockThreshold: z.number().optional(),
  })
  .passthrough();
productRouter.get("/", optionalAuth, async (req, res) => {
  const query = req.query;
  const filter = {};
  const isAdmin = ["admin", "staff", "manager", "superadmin"].includes(req.user?.role ?? "");
  if (isAdmin) {
    if (query.isActive === "true") filter.isActive = true;
    else if (query.isActive === "false") filter.isActive = false;
  } else {
    filter.isActive = true;
  }
  for (const key of ["categoryId", "subcategoryId", "brandId", "sizeChartId"]) {
    if (query[key] && query[key] !== "all") {
      filter[key] = query[key];
    }
  }
  for (const key of ["isFeatured", "isNewArrival", "isBestSeller"]) {
    if (query[key] === "true") {
      filter[key] = true;
    }
  }
  if (query.minPrice || query.maxPrice) {
    filter.$or = [
      {
        discountedPrice: {
          $gte: Number(query.minPrice ?? 0),
          ...(query.maxPrice ? { $lte: Number(query.maxPrice) } : {}),
        },
      },
      {
        $and: [
          { discountedPrice: 0 },
          {
            regularPrice: {
              $gte: Number(query.minPrice ?? 0),
              ...(query.maxPrice ? { $lte: Number(query.maxPrice) } : {}),
            },
          },
        ],
      },
    ];
  }
  if (query.size) {
    filter["variants.size"] = { $in: String(query.size).split(",") };
  }
  if (query.color) {
    filter["variants.color"] = { $in: String(query.color).split(",") };
  }
  if (query.availability === "in-stock") {
    filter.$and = [
      ...(filter.$and ?? []),
      { $or: [{ stock: { $gt: 0 } }, { "variants.stock": { $gt: 0 } }] },
    ];
  }
  if (query.search) {
    filter.$text = { $search: String(query.search) };
  }
  if (query.tag) {
    filter.tags = String(query.tag);
  }
  if (query.discounted === "true") {
    filter.discountedPrice = { $gt: 0 };
  }
  const pagination = paginationFrom(req, { createdAt: -1 });
  const sortMap = {
    price_asc: { discountedPrice: 1 },
    price_desc: { discountedPrice: -1 },
    latest: { createdAt: -1 },
    popular: { soldCount: -1 },
    rating: { ratingAverage: -1 },
    discount: { discountedPrice: -1 },
    name: { name: 1 },
  };
  if (query.sort && sortMap[String(query.sort)]) {
    pagination.sort = sortMap[String(query.sort)];
  }
  const [items, total] = await Promise.all([
    Product.find(filter).sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).lean(),
    Product.countDocuments(filter),
  ]);
  okList(res, req, items, total, pagination);
});
productRouter.get("/:id", async (req, res) => {
  const product = await Product.findOne(identifierFilter(req.params.id));
  if (!product) {
    throw AppError.notFound("Product not found");
  }
  const related = await Product.find({
    _id: { $ne: product._id },
    $or: [{ categoryId: product.categoryId }, { brandId: product.brandId }],
    isActive: true,
  })
    .limit(8)
    .lean();
  ok(res, req, { ...product.toObject(), related });
});
productRouter.post("/:id/view", async (req, res) => {
  await Product.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } });
  ok(res, req, { viewed: true });
});
productRouter.post(
  "/",
  ...admin,
  requirePermission("products", "create"),
  validate({ body: productSchema }),
  async (req, res) => {
    const data = { ...req.body, slug: req.body.slug || slugify(req.body.name) };
    if (await Product.findOne({ sku: data.sku })) {
      throw AppError.conflict("A product with this SKU already exists");
    }
    data.images = await storeMany(data.images, "product");
    data.variants = await Promise.all(
      data.variants.map(async (variant) => ({
        ...variant,
        images: await storeMany(variant.images, "variant"),
      })),
    );
    data.stock = data.hasVariants
      ? data.variants.reduce((sum, item) => sum + Number(item.stock || 0), 0)
      : (data.stock ?? 0);
    const product = await Product.create(data);
    await logActivity(req, {
      action: "create",
      module: "products",
      entityId: String(product._id),
      details: { name: product.name },
    });
    ok(res, req, product, "Product created", 201);
  },
);
productRouter.patch(
  "/:id",
  ...admin,
  requirePermission("products", "update"),
  validate({ body: productSchema.partial() }),
  async (req, res) => {
    const data = { ...req.body };
    if (data.images) {
      data.images = await storeMany(data.images, "product");
    }
    if (data.variants) {
      data.variants = await Promise.all(
        data.variants.map(async (variant) => ({
          ...variant,
          images: await storeMany(variant.images, "variant"),
        })),
      );
      if (data.hasVariants !== false) {
        data.stock = data.variants.reduce((sum, item) => sum + Number(item.stock || 0), 0);
      }
    }
    const product = await Product.findByIdAndUpdate(req.params.id, data, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!product) {
      throw AppError.notFound("Product not found");
    }
    ok(res, req, product, "Product updated");
  },
);
productRouter.delete(
  "/:id",
  ...admin,
  requirePermission("products", "delete"),
  async (req, res) => {
    await Product.findByIdAndDelete(req.params.id);
    ok(res, req, { id: req.params.id }, "Product deleted");
  },
);
// Product media management: upload, reorder/choose primary, and delete images.
productRouter.post(
  "/:id/images",
  ...admin,
  requirePermission("products", "update"),
  validate({
    body: z.object({ images: z.array(z.string().min(1)).min(1).max(10) }),
  }),
  async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw AppError.notFound("Product not found");
    }
    const stored = await storeMany(req.body.images, "product");
    product.images = [...(product.images ?? []), ...stored].slice(0, 10);
    await product.save();
    await logActivity(req, {
      action: "image-upload",
      module: "products",
      entityId: String(product._id),
      details: { count: stored.length },
    });
    ok(res, req, product.images, "Images uploaded", 201);
  },
);
productRouter.patch(
  "/:id/images",
  ...admin,
  requirePermission("products", "update"),
  validate({
    body: z.object({ images: z.array(z.string().min(1)).max(10) }),
  }),
  async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw AppError.notFound("Product not found");
    }
    const previous = product.images ?? [];
    const stored = [];
    for (const image of req.body.images) {
      stored.push(
        previous.includes(image) ? image : ((await storeMany([image], "product"))[0] ?? image),
      );
    }
    product.images = stored;
    await product.save();
    await logActivity(req, {
      action: "image-reorder",
      module: "products",
      entityId: String(product._id),
      details: { primary: stored[0] ?? "" },
    });
    ok(res, req, product.images, "Gallery saved");
  },
);
productRouter.delete(
  "/:id/images",
  ...admin,
  requirePermission("products", "delete"),
  validate({
    body: z.object({ image: z.string().min(1) }),
  }),
  async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      throw AppError.notFound("Product not found");
    }
    product.images = (product.images ?? []).filter((image) => image !== req.body.image);
    await product.save();
    await logActivity(req, {
      action: "image-delete",
      module: "products",
      entityId: String(product._id),
      details: { image: req.body.image },
    });
    ok(res, req, product.images, "Image removed");
  },
);
productRouter.post(
  "/:id/stock/check",
  optionalAuth,
  validate({
    body: z.object({ variantSku: z.string().default(""), quantity: z.number().int().min(1) }),
  }),
  async (req, res) => {
    await assertStock(String(req.params.id), req.body.variantSku, req.body.quantity);
    ok(res, req, { available: true });
  },
);
/* ------------------------------- Size charts ------------------------------ */
export const sizeChartRouter = Router();
const sizeChartSchema = z
  .object({
    title: z.string().min(2),
    unit: z.enum(["CM", "Inches"]).default("CM"),
    measurements: z
      .array(z.object({ size: z.string(), values: z.record(z.string(), z.string()).default({}) }))
      .default([]),
    categoryId: z.string().nullable().optional(),
    productId: z.string().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .passthrough();
sizeChartRouter.get("/", async (req, res) => {
  const pagination = paginationFrom(req);
  const [items, total] = await Promise.all([
    SizeChart.find().sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).lean(),
    SizeChart.countDocuments(),
  ]);
  okList(res, req, items, total, pagination);
});
sizeChartRouter.get("/:id", async (req, res) => {
  const item = await SizeChart.findById(req.params.id).lean();
  if (!item) {
    throw AppError.notFound("Size chart not found");
  }
  ok(res, req, item);
});
sizeChartRouter.post(
  "/",
  ...admin,
  requirePermission("sizeCharts", "create"),
  validate({ body: sizeChartSchema }),
  async (req, res) => {
    const item = await SizeChart.create(req.body);
    ok(res, req, item, "Size chart created", 201);
  },
);
sizeChartRouter.patch(
  "/:id",
  ...admin,
  requirePermission("sizeCharts", "update"),
  validate({ body: sizeChartSchema.partial() }),
  async (req, res) => {
    const item = await SizeChart.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!item) {
      throw AppError.notFound("Size chart not found");
    }
    ok(res, req, item, "Size chart updated");
  },
);
sizeChartRouter.delete(
  "/:id",
  ...admin,
  requirePermission("sizeCharts", "delete"),
  async (req, res) => {
    await SizeChart.findByIdAndDelete(req.params.id);
    ok(res, req, { id: req.params.id }, "Size chart deleted");
  },
);
/* -------------------------------- Inventory ------------------------------- */
export const inventoryRouter = Router();
inventoryRouter.get("/", ...admin, requirePermission("inventory", "view"), async (req, res) => {
  const query = req.query;
  const filter = {};
  if (query.productId) {
    filter.productId = query.productId;
  }
  if (query.type) {
    filter.type = query.type;
  }
  if (query.from || query.to) {
    filter.createdAt = {
      ...(query.from ? { $gte: new Date(String(query.from)) } : {}),
      ...(query.to ? { $lte: new Date(String(query.to)) } : {}),
    };
  }
  const pagination = paginationFrom(req);
  const [items, total] = await Promise.all([
    StockMovement.find(filter)
      .populate("productId", "name sku")
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    StockMovement.countDocuments(filter),
  ]);
  okList(res, req, items, total, pagination);
});
inventoryRouter.get(
  "/low-stock",
  ...admin,
  requirePermission("inventory", "view"),
  async (req, res) => {
    const products = await Product.find({ isActive: true }).lean();
    const low = products.filter((product) =>
      product.hasVariants
        ? product.variants.some((variant) => variant.stock <= product.lowStockThreshold)
        : product.stock <= product.lowStockThreshold,
    );
    ok(res, req, low);
  },
);
inventoryRouter.post(
  "/adjust",
  ...admin,
  requirePermission("inventory", "update"),
  validate({
    body: z.object({
      productId: z.string().min(1),
      variantSku: z.string().default(""),
      quantity: z.number().int(),
      type: z.enum(["stock-in", "stock-out", "adjustment"]).default("adjustment"),
      reason: z.string().default(""),
      reference: z.string().default(""),
    }),
  }),
  async (req, res) => {
    const { productId, variantSku, quantity, type, reason, reference } = req.body;
    const signedQuantity =
      type === "stock-in"
        ? Math.abs(quantity)
        : type === "stock-out"
          ? -Math.abs(quantity)
          : quantity;
    const total = await adjustStock({
      productId,
      variantSku,
      quantity: signedQuantity,
      type,
      reason,
      reference,
      req,
    });
    await logActivity(req, {
      action: "stock-adjustment",
      module: "inventory",
      entityId: productId,
      details: { quantity: signedQuantity, reason },
    });
    ok(res, req, { totalStock: total }, "Stock updated");
  },
);
