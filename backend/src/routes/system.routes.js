import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { AppError } from "../lib/AppError.js";
import { ActivityLog, Installation, Setting } from "../models/system.js";
import { Brand, Category, Product } from "../models/catalog.js";
import { Order, Payment, ReturnRequest, Review } from "../models/commerce.js";
import { Banner, Page } from "../models/content.js";
import { User } from "../models/identity.js";
import { hasPermission, requireAuth, requireAdmin, requirePermission } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { storeDataUrl, removeUpload } from "../lib/upload.js";
import { reportResponse } from "../lib/export.js";
import { seedDemoData, seedEmailTemplates } from "../lib/seed.js";
import { roundMoney } from "../lib/utils.js";
import { emitPublic } from "../lib/realtime.js";
import { logActivity } from "../lib/activity.js";
import { DEFAULT_SETTINGS } from "./content.routes.js";
const admin = [requireAuth, requireAdmin];
export const systemRouter = Router();
/* ------------------------------- Dashboard -------------------------------- */
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function pctChange(current, previous) {
  if (!previous || previous === 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function escapeRegex(input) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

systemRouter.get("/search", ...admin, requirePermission("dashboard", "view"), async (req, res) => {
  const q = String(req.query.q ?? "")
    .trim()
    .slice(0, 80);
  if (!q) {
    ok(res, req, { orders: [], products: [], customers: [] });
    return;
  }
  const rx = new RegExp(escapeRegex(q), "i");
  const canOrders = hasPermission(req.user, "orders", "view");
  const canProducts = hasPermission(req.user, "products", "view");
  const canCustomers = hasPermission(req.user, "customers", "view");

  const [orders, products, customers] = await Promise.all([
    canOrders
      ? Order.find({
          $or: [{ orderNumber: rx }, { "customer.name": rx }, { "customer.email": rx }],
        })
          .sort({ createdAt: -1 })
          .limit(5)
          .select("orderNumber customer total status createdAt")
          .lean()
      : [],
    canProducts
      ? Product.find({
          $or: [{ name: rx }, { sku: rx }, { slug: rx }],
        })
          .sort({ createdAt: -1 })
          .limit(5)
          .select("name sku slug images regularPrice discountedPrice stock isActive")
          .lean()
      : [],
    canCustomers
      ? User.find({
          role: "customer",
          $or: [{ name: rx }, { email: rx }, { mobile: rx }],
        })
          .sort({ createdAt: -1 })
          .limit(5)
          .select("name email mobile totalSpent status")
          .lean()
      : [],
  ]);

  ok(res, req, {
    orders: orders.map((o) => ({
      id: String(o._id),
      orderNumber: o.orderNumber,
      customerName: o.customer?.name ?? o.customer?.email ?? "Guest",
      total: o.total,
      status: o.status,
      createdAt: o.createdAt,
    })),
    products: products.map((p) => ({
      id: String(p._id),
      name: p.name,
      sku: p.sku,
      slug: p.slug,
      image: p.images?.[0] ?? "",
      price: p.discountedPrice > 0 ? p.discountedPrice : p.regularPrice,
      stock: p.stock,
      isActive: p.isActive,
    })),
    customers: customers.map((c) => ({
      id: String(c._id),
      name: c.name,
      email: c.email,
      totalSpent: c.totalSpent ?? 0,
      status: c.status,
    })),
  });
});

systemRouter.get("/", ...admin, requirePermission("dashboard", "view"), async (req, res) => {
  const query = req.query;
  const now = new Date();
  const dateFilter = {};
  if (query.from) {
    const parsedFrom = new Date(String(query.from));
    if (!Number.isNaN(parsedFrom.getTime())) {
      dateFilter.$gte = parsedFrom;
    }
  }
  if (query.to) {
    const parsedTo = new Date(String(query.to));
    if (!Number.isNaN(parsedTo.getTime())) {
      parsedTo.setHours(23, 59, 59, 999);
      dateFilter.$lte = parsedTo;
    }
  }
  const orderFilter = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

  // Comparison windows for % trend badges (default: last 30 days vs previous 30 days)
  const windowEnd = dateFilter.$lte ?? now;
  const windowStart = dateFilter.$gte ?? new Date(windowEnd.getTime() - 30 * 86_400_000);
  const spanMs = Math.max(86_400_000, windowEnd.getTime() - windowStart.getTime());
  const prevEnd = new Date(windowStart.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - spanMs);

  const [
    orders,
    allOrdersCount,
    customers,
    productsCount,
    activeProductsDocs,
    categoriesDocs,
    topProductsAgg,
    monthly,
    yearly,
    pendingReturns,
    currWindowOrders,
    prevWindowOrders,
    currCustomersCount,
    prevCustomersCount,
    currProductsCount,
    prevProductsCount,
  ] = await Promise.all([
    Order.find(orderFilter).sort({ createdAt: -1 }).lean(),
    Order.countDocuments(),
    User.countDocuments({ role: "customer" }),
    Product.countDocuments(),
    Product.find({ isActive: true })
      .populate("categoryId", "name")
      .populate("subcategoryId", "name")
      .lean(),
    Category.find({ parentId: null, isActive: true }).select("name slug").lean(),
    Order.aggregate([
      { $match: orderFilter },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          name: { $first: "$items.name" },
          image: { $first: "$items.image" },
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
          sales: {
            $sum: {
              $cond: [{ $in: ["$status", ["Cancelled", "Refunded"]] }, 0, "$total"],
            },
          },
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
          sales: {
            $sum: {
              $cond: [{ $in: ["$status", ["Cancelled", "Refunded"]] }, 0, "$total"],
            },
          },
          orders: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1 } },
    ]),
    ReturnRequest.countDocuments({
      status: { $in: ["Pending", "Approved", "pending", "requested"] },
    }),
    Order.find({ createdAt: { $gte: windowStart, $lte: windowEnd } })
      .select("total status")
      .lean(),
    Order.find({ createdAt: { $gte: prevStart, $lte: prevEnd } })
      .select("total status")
      .lean(),
    User.countDocuments({ role: "customer", createdAt: { $gte: windowStart, $lte: windowEnd } }),
    User.countDocuments({ role: "customer", createdAt: { $gte: prevStart, $lte: prevEnd } }),
    Product.countDocuments({ createdAt: { $gte: windowStart, $lte: windowEnd } }),
    Product.countDocuments({ createdAt: { $gte: prevStart, $lte: prevEnd } }),
  ]);

  const productById = new Map(activeProductsDocs.map((p) => [String(p._id), p]));

  const grossRevenue = roundMoney(orders.reduce((sum, order) => sum + Number(order.total ?? 0), 0));
  const netSales = roundMoney(
    orders
      .filter((order) => !["Cancelled", "Refunded"].includes(order.status))
      .reduce((sum, order) => sum + Number(order.total ?? 0), 0),
  );

  const currGross = currWindowOrders.reduce((s, o) => s + Number(o.total ?? 0), 0);
  const prevGross = prevWindowOrders.reduce((s, o) => s + Number(o.total ?? 0), 0);
  const currNet = currWindowOrders
    .filter((o) => !["Cancelled", "Refunded"].includes(o.status))
    .reduce((s, o) => s + Number(o.total ?? 0), 0);
  const prevNet = prevWindowOrders
    .filter((o) => !["Cancelled", "Refunded"].includes(o.status))
    .reduce((s, o) => s + Number(o.total ?? 0), 0);

  const count = (status) => orders.filter((order) => order.status === status).length;
  const pendingOrders = [
    "Order Placed",
    "Order Confirmed",
    "Processing",
    "Packed",
    "Shipped",
    "Out for Delivery",
    "Return Requested",
  ].reduce((sum, status) => sum + count(status), 0);
  const completedOrders = count("Delivered");
  const cancelledOrders = count("Cancelled");
  const refundedOrders = count("Refunded");

  // Enrich product stock metrics
  const stockEvaluated = activeProductsDocs.map((item) => {
    const totalStock = item.hasVariants
      ? (item.variants ?? []).reduce((sum, variant) => sum + Number(variant.stock ?? 0), 0)
      : Number(item.stock ?? 0);
    const lowestVariantStock =
      item.hasVariants && item.variants?.length
        ? Math.min(...item.variants.map((variant) => Number(variant.stock ?? 0)))
        : totalStock;
    const threshold = Number(item.lowStockThreshold ?? 5);
    const isLow = item.hasVariants
      ? (item.variants ?? []).some((variant) => Number(variant.stock ?? 0) <= threshold)
      : totalStock <= threshold;
    return {
      id: String(item._id),
      name: item.name,
      sku: item.sku,
      slug: item.slug,
      image: item.images?.[0] ?? "",
      stock: totalStock,
      lowestStock: lowestVariantStock,
      threshold,
      isLow,
    };
  });

  const strictLowStock = stockEvaluated
    .filter((item) => item.isLow)
    .sort((a, b) => a.lowestStock - b.lowestStock);
  const watchStock = stockEvaluated.sort((a, b) => a.lowestStock - b.lowestStock).slice(0, 6);

  // Hydrate top-selling products with catalog fallback when store has few orders
  const hydratedTop = topProductsAgg.map((entry) => {
    const prod = productById.get(String(entry._id));
    const catLabel = [prod?.categoryId?.name, prod?.subcategoryId?.name]
      .filter(Boolean)
      .join(" · ");
    const unitPrice = prod
      ? prod.discountedPrice > 0
        ? prod.discountedPrice
        : prod.regularPrice
      : entry.quantity > 0
        ? roundMoney(entry.revenue / entry.quantity)
        : 0;
    return {
      _id: entry._id,
      id: String(entry._id ?? ""),
      name: prod?.name ?? entry.name,
      slug: prod?.slug ?? "",
      sku: prod?.sku ?? "",
      image: prod?.images?.[0] || entry.image || "",
      categoryLabel: catLabel || "Apparel",
      price: unitPrice,
      quantity: entry.quantity,
      revenue: roundMoney(entry.revenue),
    };
  });

  if (hydratedTop.length < 4) {
    const seenIds = new Set(hydratedTop.map((t) => t.id));
    const fallbackCatalog = [...activeProductsDocs]
      .filter((p) => !seenIds.has(String(p._id)))
      .sort(
        (a, b) =>
          Number(b.soldCount ?? 0) - Number(a.soldCount ?? 0) ||
          Number(b.isBestSeller) - Number(a.isBestSeller),
      )
      .slice(0, 6 - hydratedTop.length);
    for (const p of fallbackCatalog) {
      const catLabel = [p.categoryId?.name, p.subcategoryId?.name].filter(Boolean).join(" · ");
      const unitPrice = p.discountedPrice > 0 ? p.discountedPrice : p.regularPrice;
      hydratedTop.push({
        _id: p._id,
        id: String(p._id),
        name: p.name,
        slug: p.slug,
        sku: p.sku ?? "",
        image: p.images?.[0] ?? "",
        categoryLabel: catLabel || "Collection",
        price: unitPrice,
        quantity: Number(p.soldCount ?? 0),
        revenue: roundMoney(Number(p.soldCount ?? 0) * unitPrice),
      });
    }
  }

  // Hydrate recent orders with item thumbnails
  const recentOrders = orders.slice(0, 8).map((order) => ({
    ...order,
    items: (order.items ?? []).map((item) => {
      const prod = productById.get(String(item.productId ?? ""));
      return {
        ...item,
        image: item.image || prod?.images?.[0] || "",
      };
    }),
  }));

  // Build full 12-month Jan..Dec series for the active year
  const targetYear = (dateFilter.$lte ?? now).getFullYear();
  const monthlyLookup = new Map(
    monthly.map((item) => [`${item._id.year}-${item._id.month}`, item]),
  );
  const monthlySeries = MONTH_NAMES.map((shortLabel, idx) => {
    const monthNum = idx + 1;
    const hit = monthlyLookup.get(`${targetYear}-${monthNum}`);
    return {
      month: monthNum,
      shortLabel,
      label: `${shortLabel} ${targetYear}`,
      sales: roundMoney(hit?.sales ?? 0),
      revenue: roundMoney(hit?.revenue ?? 0),
      orders: hit?.orders ?? 0,
    };
  });

  const yearlyLookup = new Map(yearly.map((item) => [item._id.year, item]));
  const yearlySeries = Array.from({ length: 5 }, (_, i) => {
    const yr = targetYear - 4 + i;
    const hit = yearlyLookup.get(yr);
    return {
      label: String(yr),
      shortLabel: String(yr),
      sales: roundMoney(hit?.sales ?? 0),
      revenue: roundMoney(hit?.revenue ?? 0),
      orders: hit?.orders ?? 0,
    };
  });

  // Category distribution (product count + order sales)
  const categoryMap = new Map(
    categoriesDocs.map((c) => [
      String(c._id),
      { id: String(c._id), name: c.name, products: 0, sold: 0 },
    ]),
  );
  for (const prod of activeProductsDocs) {
    const cid = String(prod.categoryId?._id ?? prod.categoryId ?? "");
    if (categoryMap.has(cid)) {
      const rec = categoryMap.get(cid);
      rec.products += 1;
      rec.sold += Number(prod.soldCount ?? 0);
    }
  }

  ok(res, req, {
    totalSales: netSales,
    totalRevenue: grossRevenue,
    totalOrders: orders.length,
    allTimeOrders: allOrdersCount,
    totalCustomers: customers,
    totalProducts: productsCount,
    activeProducts: activeProductsDocs.length,
    pendingOrders,
    completedOrders,
    cancelledOrders,
    refundedOrders,
    pendingReturns,
    trends: {
      salesPct: pctChange(currNet, prevNet),
      revenuePct: pctChange(currGross, prevGross),
      ordersPct: pctChange(currWindowOrders.length, prevWindowOrders.length),
      customersPct: pctChange(currCustomersCount, prevCustomersCount),
      productsPct: pctChange(currProductsCount, prevProductsCount),
    },
    statusBreakdown: {
      pending: count("Order Placed") + count("Order Confirmed"),
      processing: count("Processing") + count("Packed"),
      shipped: count("Shipped") + count("Out for Delivery"),
      delivered: completedOrders,
      cancelled: cancelledOrders,
      returned: count("Return Requested") + refundedOrders,
    },
    categoryBreakdown: [...categoryMap.values()],
    lowStockCount: strictLowStock.length,
    lowStockProducts: strictLowStock,
    watchStockProducts: watchStock,
    recentOrders,
    topSellingProducts: hydratedTop.slice(0, 5),
    monthlySeries,
    yearlySeries,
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
  showProcess: z.boolean().default(true),
  showReviews: z.boolean().default(true),
  offerTitle: z.string().default("Season offers"),
  offerDescription: z.string().default("Selected pieces, reduced for a limited time."),
});
function homepageSettings(value) {
  const parsed = homepageSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : homepageSchema.parse({});
}
homepageRouter.get("/", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  const [setting, tickerSetting] = await Promise.all([
    Setting.findOne({ key: "homepage" }).lean(),
    Setting.findOne({ key: "ticker" }).lean(),
  ]);
  const sections = homepageSettings(setting?.value);
  const ticker = {
    ...DEFAULT_SETTINGS.ticker,
    ...(tickerSetting?.value && typeof tickerSetting.value === "object" ? tickerSetting.value : {}),
  };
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
    reviews,
    reviewStatsAgg,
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
    Review.find({ status: "approved" })
      .populate("productId", "name slug")
      .select("-email -userId")
      .sort({ createdAt: -1 })
      .limit(12)
      .lean(),
    Review.aggregate([
      { $match: { status: "approved" } },
      { $group: { _id: null, average: { $avg: "$rating" }, total: { $sum: 1 } } },
    ]),
  ]);

  const statsDoc = reviewStatsAgg?.[0] ?? null;
  const reviewStats = {
    average: statsDoc ? Math.round(Number(statsDoc.average ?? 0) * 10) / 10 : 0,
    total: Number(statsDoc?.total ?? 0),
  };

  const countMap = new Map(productCounts.map((c) => [String(c._id), c.count]));
  const rolledUpCountMap = new Map();
  const buildTree = (parentId) =>
    allCategories
      .filter((item) => String(item.parentId ?? "null") === String(parentId))
      .map((item) => {
        const children = buildTree(String(item._id));
        const directCount = countMap.get(String(item._id)) ?? 0;
        const childCount = children.reduce((sum, child) => sum + child.productCount, 0);
        const productCount = directCount + childCount;
        rolledUpCountMap.set(String(item._id), productCount);
        return {
          ...item,
          productCount,
          children,
        };
      });
  const categoryTree = buildTree(null);

  const findCategoryIds = (needle) =>
    allCategories
      .filter((c) => `${c.slug} ${c.name}`.toLowerCase().includes(needle))
      .map((c) => c._id);

  const [menCatIds, womenCatIds, girlsCatIds, boysCatIds, kidsParentIds] = [
    findCategoryIds("men").filter((id) => {
      const cat = allCategories.find((c) => String(c._id) === String(id));
      return cat && !`${cat.slug} ${cat.name}`.toLowerCase().includes("women");
    }),
    findCategoryIds("women"),
    findCategoryIds("girl"),
    findCategoryIds("boy"),
    findCategoryIds("kid"),
  ];
  const kidsCatIds = [...new Set([...kidsParentIds, ...boysCatIds])];

  const [menProducts, womenProducts, kidsProducts, girlsProducts] = await Promise.all([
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
          ...(girlsCatIds.length ? { categoryId: { $nin: girlsCatIds } } : {}),
        })
          .limit(3)
          .lean()
      : Promise.resolve([]),
    girlsCatIds.length
      ? Product.find({
          isActive: true,
          $or: [{ categoryId: { $in: girlsCatIds } }, { subcategoryId: { $in: girlsCatIds } }],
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
    categories: categories.map((c) => ({
      ...c,
      productCount: rolledUpCountMap.get(String(c._id)) ?? countMap.get(String(c._id)) ?? 0,
    })),
    categoryTree,
    brands,
    offers,
    pages,
    storyProducts: {
      men: menProducts.length ? menProducts : featured.slice(0, 3),
      women: womenProducts.length ? womenProducts : newArrivals.slice(0, 3),
      kids: kidsProducts.length ? kidsProducts : trending.slice(0, 3),
      girls: girlsProducts.length ? girlsProducts : [],
    },
    reviews,
    reviewStats,
    sections,
    ticker,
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
  await logActivity(req, {
    action: "update",
    module: "banners",
    entityId: "homepage",
    details: { offerTitle: value.offerTitle },
  });
  emitPublic("home:updated", value);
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
