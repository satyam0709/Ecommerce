import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { AppError } from "../lib/AppError.js";
import { ActivityLog, Installation, Setting } from "../models/system.js";
import { Brand, Category, Product } from "../models/catalog.js";
import { Order, Payment, ReturnRequest } from "../models/commerce.js";
import { Banner, Page } from "../models/content.js";
import { User } from "../models/identity.js";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { storeDataUrl, removeUpload } from "../lib/upload.js";
import { reportResponse } from "../lib/export.js";
import { seedDemoData, seedEmailTemplates } from "../lib/seed.js";
import { roundMoney } from "../lib/utils.js";
const admin = [requireAuth, requireAdmin];
export const systemRouter = Router();
/* ------------------------------- Dashboard -------------------------------- */
systemRouter.get("/", ...admin, requirePermission("dashboard", "view"), async (req, res) => {
  const query = req.query;
  const dateFilter = {};
  if (query.from) {
    dateFilter.$gte = new Date(String(query.from));
  }
  if (query.to) {
    dateFilter.$lte = new Date(String(query.to));
  }
  const orderFilter = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
  const [orders, allOrders, customers, products, lowStockProducts, topProducts, monthly, yearly] =
    await Promise.all([
      Order.find(orderFilter).sort({ createdAt: -1 }).lean(),
      Order.countDocuments(),
      User.countDocuments({ role: "customer" }),
      Product.countDocuments(),
      Product.find({ isActive: true }).lean(),
      Order.aggregate([
        { $match: orderFilter },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            name: { $first: "$items.name" },
            quantity: { $sum: "$items.quantity" },
            revenue: { $sum: "$items.total" },
          },
        },
        { $sort: { quantity: -1 } },
        { $limit: 6 },
      ]),
      Order.aggregate([
        { $match: orderFilter },
        {
          $group: {
            _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
            revenue: { $sum: "$total" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
        { $limit: 24 },
      ]),
      Order.aggregate([
        { $match: orderFilter },
        {
          $group: {
            _id: { year: { $year: "$createdAt" } },
            revenue: { $sum: "$total" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1 } },
      ]),
    ]);
  const revenue = roundMoney(orders.reduce((sum, order) => sum + order.total, 0));
  const count = (status) => orders.filter((order) => order.status === status).length;
  const lowStock = lowStockProducts.filter((product) =>
    product.hasVariants
      ? product.variants.some((variant) => variant.stock <= product.lowStockThreshold)
      : product.stock <= product.lowStockThreshold,
  );
  ok(res, req, {
    totalSales: revenue,
    totalRevenue: revenue,
    totalOrders: orders.length,
    allTimeOrders: allOrders,
    totalCustomers: customers,
    totalProducts: products,
    pendingOrders: [
      "Order Placed",
      "Order Confirmed",
      "Processing",
      "Packed",
      "Shipped",
      "Out for Delivery",
      "Return Requested",
    ].reduce((sum, status) => sum + count(status), 0),
    completedOrders: count("Delivered"),
    cancelledOrders: count("Cancelled"),
    refundedOrders: count("Refunded"),
    lowStockProducts: lowStock.map((item) => ({
      id: String(item._id),
      name: item.name,
      stock: item.hasVariants
        ? item.variants.reduce((sum, variant) => sum + variant.stock, 0)
        : item.stock,
      threshold: item.lowStockThreshold,
    })),
    recentOrders: orders.slice(0, 8),
    topSellingProducts: topProducts,
    salesGraph: monthly.map((item) => ({
      label: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
      revenue: roundMoney(item.revenue),
      orders: item.orders,
    })),
    yearlyGraph: yearly.map((item) => ({
      label: String(item._id.year),
      revenue: roundMoney(item.revenue),
      orders: item.orders,
    })),
  });
});
/* --------------------------------- Reports -------------------------------- */
export const reportRouter = Router();
reportRouter.use(...admin, requirePermission("reports", "view"), (req, res, next) => {
  if (req.query.export === "csv" || req.query.export === "pdf") {
    requirePermission("reports", "export")(req, res, next);
    return;
  }
  next();
});
reportRouter.get("/sales", async (req, res) => {
  const groupBy = String(req.query.groupBy ?? "day");
  const orders = await Order.find().lean();
  const buckets = new Map();
  for (const order of orders) {
    const date = new Date(order.createdAt);
    let key;
    if (groupBy === "month") {
      key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    } else if (groupBy === "year") {
      key = String(date.getFullYear());
    } else {
      key = date.toISOString().slice(0, 10);
    }
    const bucket = buckets.get(key) ?? { revenue: 0, orders: 0 };
    bucket.revenue += order.total;
    bucket.orders += 1;
    buckets.set(key, bucket);
  }
  const rows = [...buckets.entries()]
    .map(([period, value]) => ({ period, ...value, revenue: roundMoney(value.revenue) }))
    .sort((a, b) => a.period.localeCompare(b.period));
  if (reportResponse(req, res, rows, `sales-${groupBy}`, `Sales report (${groupBy})`)) {
    return;
  }
  ok(res, req, rows);
});
reportRouter.get("/products", async (req, res) => {
  const orders = await Order.find().lean();
  const map = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      const key = String(item.productId);
      const entry = map.get(key) ?? { name: item.name, quantity: 0, revenue: 0 };
      entry.quantity += item.quantity;
      entry.revenue += item.total;
      map.set(key, entry);
    }
  }
  const rows = [...map.entries()]
    .map(([id, value]) => ({ productId: id, ...value, revenue: roundMoney(value.revenue) }))
    .sort((a, b) => b.revenue - a.revenue);
  if (reportResponse(req, res, rows, "product-sales", "Product-wise sales")) {
    return;
  }
  ok(res, req, rows);
});
reportRouter.get("/categories", async (req, res) => {
  const products = await Product.find().lean();
  const categoryNames = new Map(
    (await Category.find().lean()).map((item) => [String(item._id), String(item.name)]),
  );
  const brandNames = new Map(
    (await Brand.find().lean()).map((item) => [String(item._id), String(item.name)]),
  );
  const orders = await Order.find().lean();
  const byCategory = new Map();
  const byBrand = new Map();
  for (const order of orders) {
    for (const item of order.items) {
      const product = products.find((entry) => String(entry._id) === String(item.productId));
      if (!product) {
        continue;
      }
      const category = categoryNames.get(String(product.categoryId)) ?? "Uncategorized";
      const brand = brandNames.get(String(product.brandId ?? "")) ?? "Unbranded";
      byCategory.set(category, (byCategory.get(category) ?? 0) + Number(item.total));
      byBrand.set(brand, (byBrand.get(brand) ?? 0) + Number(item.total));
    }
  }
  const categoryRows = [...byCategory.entries()].map(([name, revenue]) => ({
    name,
    revenue: roundMoney(revenue),
  }));
  const brandRows = [...byBrand.entries()].map(([name, revenue]) => ({
    name,
    revenue: roundMoney(revenue),
  }));
  const exportRows = [
    ...categoryRows.map((row) => ({ type: "Category", ...row })),
    ...brandRows.map((row) => ({ type: "Brand", ...row })),
  ];
  if (reportResponse(req, res, exportRows, "category-brand-sales", "Category and brand sales")) {
    return;
  }
  ok(res, req, { categories: categoryRows, brands: brandRows });
});
reportRouter.get("/customers", async (req, res) => {
  const orders = await Order.find().lean();
  const map = new Map();
  for (const order of orders) {
    const key = order.customer.email;
    const entry = map.get(key) ?? {
      customer: order.customer.name,
      email: key,
      orders: 0,
      spent: 0,
    };
    entry.orders += 1;
    entry.spent += order.total;
    map.set(key, entry);
  }
  const rows = [...map.values()]
    .map((item) => ({ ...item, spent: roundMoney(item.spent) }))
    .sort((a, b) => b.spent - a.spent);
  if (reportResponse(req, res, rows, "customer-sales", "Customer-wise sales")) {
    return;
  }
  ok(res, req, rows);
});
reportRouter.get("/orders", async (req, res) => {
  const rows = await Order.aggregate([
    { $group: { _id: "$status", count: { $sum: 1 }, revenue: { $sum: "$total" } } },
    { $sort: { count: -1 } },
  ]);
  const data = rows.map((row) => ({
    status: row._id,
    count: row.count,
    revenue: roundMoney(row.revenue),
  }));
  if (reportResponse(req, res, data, "order-status-report", "Order status report")) {
    return;
  }
  ok(res, req, data);
});
reportRouter.get("/payments", async (req, res) => {
  const rows = await Payment.aggregate([
    {
      $group: {
        _id: { provider: "$provider", status: "$status" },
        count: { $sum: 1 },
        amount: { $sum: "$amount" },
      },
    },
  ]);
  const data = rows.map((row) => ({
    provider: row._id.provider,
    status: row._id.status,
    count: row.count,
    amount: roundMoney(row.amount),
  }));
  if (reportResponse(req, res, data, "payment-report", "Payment report")) {
    return;
  }
  ok(res, req, data);
});
reportRouter.get("/returns", async (req, res) => {
  const rows = await ReturnRequest.aggregate([
    { $group: { _id: "$status", count: { $sum: 1 }, refunded: { $sum: "$refundAmount" } } },
  ]);
  const data = rows.map((row) => ({
    status: row._id,
    count: row.count,
    refunded: roundMoney(row.refunded),
  }));
  if (reportResponse(req, res, data, "return-refund-report", "Return and refund report")) {
    return;
  }
  ok(res, req, data);
});
reportRouter.get("/tax", async (req, res) => {
  const orders = await Order.find().lean();
  const buckets = new Map();
  for (const order of orders) {
    const date = new Date(order.createdAt);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const tax = order.taxBreakdown ?? {};
    const bucket = buckets.get(key) ?? {
      taxableAmount: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: 0,
      orders: 0,
    };
    bucket.taxableAmount += Number(tax.taxableAmount ?? 0);
    bucket.cgst += Number(tax.cgst ?? 0);
    bucket.sgst += Number(tax.sgst ?? 0);
    bucket.igst += Number(tax.igst ?? 0);
    bucket.total += Number(tax.total ?? 0);
    bucket.orders += 1;
    buckets.set(key, bucket);
  }
  const rows = [...buckets.entries()]
    .map(([period, value]) => ({
      period,
      ...value,
      taxableAmount: roundMoney(value.taxableAmount),
      total: roundMoney(value.total),
    }))
    .sort((a, b) => a.period.localeCompare(b.period));
  if (reportResponse(req, res, rows, "tax-report", "Tax / GST report")) {
    return;
  }
  ok(res, req, rows);
});
function inventoryRows(products) {
  return products.map((product) => {
    const stock = product.hasVariants
      ? product.variants.reduce((sum, variant) => sum + Number(variant.stock ?? 0), 0)
      : Number(product.stock ?? 0);
    const threshold = Number(product.lowStockThreshold ?? 0);
    return {
      name: product.name,
      sku: product.sku,
      stock,
      threshold,
      status: !product.isActive ? "inactive" : stock <= 0 ? "out-of-stock" : "active",
      lowStock: stock <= threshold,
    };
  });
}
reportRouter.get("/inventory", async (req, res) => {
  const products = await Product.find().lean();
  const rows = inventoryRows(products);
  if (reportResponse(req, res, rows, "inventory-report", "Inventory report")) {
    return;
  }
  ok(res, req, rows);
});
reportRouter.get("/low-stock", async (req, res) => {
  const products = await Product.find({ isActive: true }).lean();
  const rows = inventoryRows(products)
    .filter((row) => row.lowStock)
    .sort((a, b) => a.stock - b.stock);
  if (reportResponse(req, res, rows, "low-stock-report", "Low-stock report")) {
    return;
  }
  ok(res, req, rows);
});
/* -------------------------------- Activity -------------------------------- */
export const activityRouter = Router();
activityRouter.get("/", ...admin, requirePermission("activity", "view"), async (req, res) => {
  const query = req.query;
  const filter = {};
  if (query.module && query.module !== "all") {
    filter.module = query.module;
  }
  if (query.action && query.action !== "all") {
    filter.action = query.action;
  }
  if (query.from || query.to) {
    filter.createdAt = {
      ...(query.from ? { $gte: new Date(String(query.from)) } : {}),
      ...(query.to ? { $lte: new Date(String(query.to)) } : {}),
    };
  }
  const pagination = paginationFrom(req);
  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);
  okList(res, req, items, total, pagination);
});
/* ------------------------------- Installation ----------------------------- */
export const installationRouter = Router();
function setupTokenMatches(candidate) {
  const expected = Buffer.from(env.INSTALLATION_SETUP_TOKEN ?? "", "utf8");
  const actual = Buffer.from(typeof candidate === "string" ? candidate : "", "utf8");
  return (
    expected.length >= 32 && actual.length === expected.length && timingSafeEqual(actual, expected)
  );
}
async function acquireInstallationLock() {
  await Installation.init();
  const legacy = await Installation.findOne({ singletonKey: { $exists: false } })
    .sort({ createdAt: 1 })
    .exec();
  if (legacy) {
    await Installation.updateOne(
      { _id: legacy._id, singletonKey: { $exists: false } },
      { $set: { singletonKey: "primary" } },
    );
  }
  const existing = await Installation.findOne({ singletonKey: "primary" }).lean();
  if (existing?.locked) {
    throw AppError.conflict("Installation is already locked");
  }
  if (await User.exists({ role: { $in: ["admin", "superadmin"] } })) {
    throw AppError.conflict("An administrator already exists");
  }
  let installation;
  try {
    installation = await Installation.findOneAndUpdate(
      {
        singletonKey: "primary",
        locked: { $ne: true },
        installing: { $ne: true },
      },
      {
        $set: { installing: true },
        $setOnInsert: { singletonKey: "primary" },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    ).exec();
  } catch (error) {
    if (error?.code === 11000) {
      throw AppError.conflict("Installation is already in progress or locked");
    }
    throw error;
  }
  if (!installation) {
    throw AppError.conflict("Installation is already in progress or locked");
  }
  return installation;
}
installationRouter.get("/status", async (req, res) => {
  const record = await Installation.findOne().lean();
  const adminCount = await User.countDocuments({ role: { $in: ["admin", "superadmin"] } });
  ok(res, req, {
    installed: Boolean(record?.locked) || adminCount > 0,
    locked: Boolean(record?.locked) || adminCount > 0,
    completedAt: record?.completedAt ?? null,
    version: record?.version ?? "1.0.0",
    nodeVersion: process.version,
    mongoConfigured: Boolean(env.MONGODB_URI),
  });
});
installationRouter.post(
  "/install",
  validate({
    body: z.object({
      siteName: z.string().min(2),
      adminName: z.string().min(2),
      adminEmail: z.email(),
      adminPassword: z.string().min(8),
      currency: z.string().default("INR"),
      timezone: z.string().default("Asia/Kolkata"),
      demoData: z.boolean().default(true),
      licenseKey: z.string().default(""),
    }),
  }),
  async (req, res) => {
    if (!env.INSTALLATION_SETUP_TOKEN) {
      throw new AppError("Installation setup token is not configured", 503, {
        code: "INSTALLATION_NOT_CONFIGURED",
      });
    }
    if (!setupTokenMatches(req.get("x-installation-token"))) {
      throw AppError.unauthorized("A valid one-time installation setup token is required");
    }
    const installation = await acquireInstallationLock();
    try {
      if (await User.exists({ role: { $in: ["admin", "superadmin"] } })) {
        throw AppError.conflict("An administrator already exists");
      }
      await seedEmailTemplates();
      await seedDemoData(req.body.adminEmail, req.body.adminPassword);
      await Setting.updateOne(
        { key: "site" },
        {
          $set: {
            "value.name": req.body.siteName,
            "value.currency": req.body.currency,
            "value.timezone": req.body.timezone,
            "value.adminEmail": req.body.adminEmail,
          },
        },
      );
      await Installation.findOneAndUpdate(
        { _id: installation._id, installing: true, locked: false },
        {
          $set: {
            locked: true,
            installing: false,
            completedAt: new Date(),
            version: "1.0.0",
            licenseKey: req.body.licenseKey,
            adminEmail: req.body.adminEmail,
          },
        },
        { returnDocument: "after" },
      );
      ok(res, req, { installed: true, adminEmail: req.body.adminEmail }, "Installation complete");
    } catch (error) {
      await Installation.updateOne(
        { _id: installation._id, locked: false },
        { $set: { installing: false } },
      );
      throw error;
    }
  },
);
/* --------------------------------- Uploads -------------------------------- */
export const uploadRouter = Router();
uploadRouter.post(
  "/",
  requireAuth,
  validate({ body: z.object({ dataUrl: z.string(), prefix: z.string().default("file") }) }),
  async (req, res) => {
    const url = await storeDataUrl(req.body.dataUrl, req.body.prefix.replace(/[^a-z0-9-]/gi, ""));
    ok(res, req, { url }, "File uploaded", 201);
  },
);
uploadRouter.delete(
  "/",
  ...admin,
  requirePermission("uploads", "delete"),
  validate({ body: z.object({ url: z.string() }) }),
  async (req, res) => {
    await removeUpload(req.body.url);
    ok(res, req, { removed: true }, "File removed");
  },
);
/* --------------------------------- Homepage ------------------------------- */
export const homepageRouter = Router();
const homepageSchema = z.object({
  featuredProductIds: z.array(z.string()).default([]),
  featuredCategoryIds: z.array(z.string()).default([]),
  showBanners: z.boolean().default(true),
  showNewArrivals: z.boolean().default(true),
  showFeatured: z.boolean().default(true),
  showBestSellers: z.boolean().default(true),
  showOffers: z.boolean().default(true),
  showBrands: z.boolean().default(true),
  offerTitle: z.string().default("Season offers"),
  offerDescription: z.string().default("Selected pieces, reduced for a limited time."),
});
function homepageSettings(value) {
  const parsed = homepageSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : homepageSchema.parse({});
}
homepageRouter.get("/", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  const setting = await Setting.findOne({ key: "homepage" }).lean();
  const sections = homepageSettings(setting?.value);
  const featuredFilter = sections.featuredProductIds.length
    ? { _id: { $in: sections.featuredProductIds } }
    : { isFeatured: true };
  const categoryFilter = sections.featuredCategoryIds.length
    ? { _id: { $in: sections.featuredCategoryIds } }
    : { parentId: null };
  const [
    banners,
    featured,
    newArrivals,
    bestSellers,
    trending,
    categories,
    allCategories,
    brands,
    offers,
    pages,
    productCounts,
  ] = await Promise.all([
    Banner.find({ isActive: true }).sort({ displayOrder: 1 }).limit(5).lean(),
    Product.find({ isActive: true, ...featuredFilter })
      .limit(8)
      .lean(),
    Product.find({ isActive: true, isNewArrival: true }).sort({ createdAt: -1 }).limit(8).lean(),
    Product.find({ isActive: true, isBestSeller: true }).limit(8).lean(),
    Product.find({ isActive: true }).sort({ soldCount: -1, viewCount: -1 }).limit(8).lean(),
    Category.find({ isActive: true, ...categoryFilter })
      .sort({ displayOrder: 1 })
      .limit(8)
      .lean(),
    Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }).lean(),
    Brand.find({ isActive: true }).sort({ displayOrder: 1 }).limit(12).lean(),
    Product.find({ isActive: true, discountedPrice: { $gt: 0 } })
      .sort({ soldCount: -1, createdAt: -1 })
      .limit(8)
      .lean(),
    Page.find({ isActive: true }).select("title slug").sort({ title: 1 }).lean(),
    Product.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(productCounts.map((c) => [String(c._id), c.count]));
  const buildTree = (parentId) =>
    allCategories
      .filter((item) => String(item.parentId ?? "null") === String(parentId))
      .map((item) => ({
        ...item,
        productCount: countMap.get(String(item._id)) ?? 0,
        children: buildTree(String(item._id)),
      }));
  const categoryTree = buildTree(null);

  const findCategoryIds = (needle) =>
    allCategories
      .filter((c) => `${c.slug} ${c.name}`.toLowerCase().includes(needle))
      .map((c) => c._id);

  const [menCatIds, womenCatIds, kidsCatIds] = [
    findCategoryIds("men").filter((id) => {
      const cat = allCategories.find((c) => String(c._id) === String(id));
      return cat && !`${cat.slug} ${cat.name}`.toLowerCase().includes("women");
    }),
    findCategoryIds("women"),
    findCategoryIds("kid"),
  ];

  const [menProducts, womenProducts, kidsProducts] = await Promise.all([
    menCatIds.length
      ? Product.find({
          isActive: true,
          $or: [{ categoryId: { $in: menCatIds } }, { subcategoryId: { $in: menCatIds } }],
        })
          .limit(3)
          .lean()
      : Promise.resolve([]),
    womenCatIds.length
      ? Product.find({
          isActive: true,
          $or: [{ categoryId: { $in: womenCatIds } }, { subcategoryId: { $in: womenCatIds } }],
        })
          .limit(3)
          .lean()
      : Promise.resolve([]),
    kidsCatIds.length
      ? Product.find({
          isActive: true,
          $or: [{ categoryId: { $in: kidsCatIds } }, { subcategoryId: { $in: kidsCatIds } }],
        })
          .limit(3)
          .lean()
      : Promise.resolve([]),
  ]);

  ok(res, req, {
    banners,
    featured,
    newArrivals,
    bestSellers,
    trending,
    categories: categories.map((c) => ({ ...c, productCount: countMap.get(String(c._id)) ?? 0 })),
    categoryTree,
    brands,
    offers,
    pages,
    storyProducts: {
      men: menProducts.length ? menProducts : featured.slice(0, 3),
      women: womenProducts.length ? womenProducts : newArrivals.slice(0, 3),
      kids: kidsProducts.length ? kidsProducts : trending.slice(0, 3),
    },
    sections,
    serverTime: new Date().toISOString(),
  });
});
const saveHomepage = async (req, res) => {
  const value = homepageSchema.parse(req.body);
  await Setting.findOneAndUpdate(
    { key: "homepage" },
    { $set: { key: "homepage", value, group: "homepage", label: "Homepage sections" } },
    { upsert: true, returnDocument: "after" },
  );
  ok(res, req, value, "Homepage settings saved");
};
homepageRouter.put(
  "/",
  ...admin,
  requirePermission("banners", "update"),
  validate({ body: homepageSchema }),
  saveHomepage,
);
homepageRouter.patch(
  "/",
  ...admin,
  requirePermission("banners", "update"),
  validate({ body: homepageSchema }),
  saveHomepage,
);
/* ------------------------------------ SEO --------------------------------- */
export const seoRouter = Router();
seoRouter.get("/robots.txt", (_req, res) => {
  const base = env.CORS_ORIGINS[0] ?? "http://localhost:3000";
  res.type("text/plain").send(`User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
});
seoRouter.get("/sitemap.xml", async (req, res) => {
  const base = env.CORS_ORIGINS[0] ?? "http://localhost:3000";
  const [products, categories, pages] = await Promise.all([
    Product.find({ isActive: true }).select("slug updatedAt").lean(),
    Category.find({ isActive: true }).select("slug updatedAt").lean(),
    import("../models/content.js").then(({ Page }) =>
      Page.find({ isActive: true }).select("slug updatedAt").lean(),
    ),
  ]);
  const urls = [
    "",
    "/shop",
    ...products.map((item) => `/product/${item.slug}`),
    ...categories.map((item) => `/shop?category=${item.slug}`),
    ...pages.map((item) => `/pages/${item.slug}`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((url) => `  <url><loc>${base}${url}</loc><changefreq>weekly</changefreq></url>`)
    .join("\n")}\n</urlset>`;
  res.type("application/xml").send(xml);
});
