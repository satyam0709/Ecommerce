import { Router } from "express";
import { ok } from "../lib/http.js";
import { roundMoney } from "../lib/utils.js";
import { hasPermission, requireAdmin, requireAuth, requirePermission } from "../middleware/auth.js";
import { Category, Product } from "../models/catalog.js";
import { Order, ReturnRequest } from "../models/commerce.js";
import { User } from "../models/identity.js";
import { Setting } from "../models/system.js";

export const adminDashboardRouter = Router();

const guard = [requireAuth, requireAdmin, requirePermission("dashboard", "view")];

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

function parseDateWindow(query) {
  const now = new Date();
  let from = null;
  let to = null;

  if (query.from) {
    const parsedFrom = new Date(String(query.from));
    if (!Number.isNaN(parsedFrom.getTime())) {
      parsedFrom.setHours(0, 0, 0, 0);
      from = parsedFrom;
    }
  }
  if (query.to) {
    const parsedTo = new Date(String(query.to));
    if (!Number.isNaN(parsedTo.getTime())) {
      parsedTo.setHours(23, 59, 59, 999);
      to = parsedTo;
    }
  }

  const createdAt = {};
  if (from) createdAt.$gte = from;
  if (to) createdAt.$lte = to;
  const orderMatch = Object.keys(createdAt).length > 0 ? { createdAt } : {};

  // Previous equal-duration period for % change calculation
  const effectiveEnd = to ?? now;
  const effectiveStart = from ?? new Date(effectiveEnd.getFullYear(), effectiveEnd.getMonth(), 1);
  const spanMs = Math.max(86_400_000, effectiveEnd.getTime() - effectiveStart.getTime());
  const prevEnd = new Date(effectiveStart.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - spanMs);

  return { now, from, to, orderMatch, effectiveStart, effectiveEnd, prevStart, prevEnd };
}

function pctChange(current, previous) {
  if (!previous || previous === 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function clampLimit(raw, fallback = 5, max = 25) {
  const n = Number.parseInt(String(raw ?? fallback), 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getStoreSiteCurrency() {
  const siteDoc = await Setting.findOne({ key: "site" }).lean();
  const site = siteDoc?.value ?? {};
  return {
    storeName: site.name || "Loom & Line",
    currency: site.currency || "INR",
    currencySymbol: site.currencySymbol || "₹",
  };
}

/**
 * GET /summary?from&to
 * KPIs + % change vs previous period + status action card counts
 */
adminDashboardRouter.get("/summary", ...guard, async (req, res) => {
  const { orderMatch, effectiveStart, effectiveEnd, prevStart, prevEnd } = parseDateWindow(
    req.query,
  );

  const [
    periodAgg,
    currAgg,
    prevAgg,
    totalCustomers,
    currCustomers,
    prevCustomers,
    totalProducts,
    activeProducts,
    currProducts,
    prevProducts,
    lowStockDocs,
    pendingReturns,
    siteMeta,
  ] = await Promise.all([
    Order.aggregate([
      { $match: orderMatch },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: "$total" },
          totalSales: {
            $sum: {
              $cond: [{ $in: ["$status", ["Cancelled", "Refunded"]] }, 0, "$total"],
            },
          },
          pendingOrders: {
            $sum: {
              $cond: [
                {
                  $in: [
                    "$status",
                    [
                      "Order Placed",
                      "Order Confirmed",
                      "Processing",
                      "Packed",
                      "Shipped",
                      "Out for Delivery",
                      "Return Requested",
                    ],
                  ],
                },
                1,
                0,
              ],
            },
          },
          completedOrders: {
            $sum: { $cond: [{ $eq: ["$status", "Delivered"] }, 1, 0] },
          },
          cancelledOrders: {
            $sum: { $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0] },
          },
        },
      },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: effectiveStart, $lte: effectiveEnd } } },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: "$total" },
          sales: {
            $sum: {
              $cond: [{ $in: ["$status", ["Cancelled", "Refunded"]] }, 0, "$total"],
            },
          },
        },
      },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: prevStart, $lte: prevEnd } } },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: "$total" },
          sales: {
            $sum: {
              $cond: [{ $in: ["$status", ["Cancelled", "Refunded"]] }, 0, "$total"],
            },
          },
        },
      },
    ]),
    User.countDocuments({ role: "customer" }),
    User.countDocuments({
      role: "customer",
      createdAt: { $gte: effectiveStart, $lte: effectiveEnd },
    }),
    User.countDocuments({ role: "customer", createdAt: { $gte: prevStart, $lte: prevEnd } }),
    Product.countDocuments(),
    Product.countDocuments({ isActive: true }),
    Product.countDocuments({ createdAt: { $gte: effectiveStart, $lte: effectiveEnd } }),
    Product.countDocuments({ createdAt: { $gte: prevStart, $lte: prevEnd } }),
    Product.find({ isActive: true }).select("hasVariants variants stock lowStockThreshold").lean(),
    ReturnRequest.countDocuments({
      status: { $in: ["Pending", "Approved", "pending", "requested"] },
    }),
    getStoreSiteCurrency(),
  ]);

  const lowStockCount = lowStockDocs.filter((p) => {
    const threshold = Number(p.lowStockThreshold ?? 5);
    return p.hasVariants
      ? (p.variants ?? []).some((v) => Number(v.stock ?? 0) <= threshold)
      : Number(p.stock ?? 0) <= threshold;
  }).length;

  const p = periodAgg[0] ?? {
    totalOrders: 0,
    totalRevenue: 0,
    totalSales: 0,
    pendingOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
  };
  const c = currAgg[0] ?? { orders: 0, revenue: 0, sales: 0 };
  const pr = prevAgg[0] ?? { orders: 0, revenue: 0, sales: 0 };

  ok(res, req, {
    ...siteMeta,
    totalSales: roundMoney(p.totalSales),
    totalRevenue: roundMoney(p.totalRevenue),
    totalOrders: p.totalOrders,
    totalCustomers,
    totalProducts,
    activeProducts,
    pendingOrders: p.pendingOrders,
    completedOrders: p.completedOrders,
    cancelledOrders: p.cancelledOrders,
    lowStockCount,
    pendingReturns,
    changes: {
      salesPct: pctChange(c.sales, pr.sales),
      revenuePct: pctChange(c.revenue, pr.revenue),
      ordersPct: pctChange(c.orders, pr.orders),
      customersPct: pctChange(currCustomers, prevCustomers),
      productsPct: pctChange(currProducts, prevProducts),
    },
  });
});

/**
 * GET /sales-chart?range=monthly|yearly&from&to
 */
adminDashboardRouter.get("/sales-chart", ...guard, async (req, res) => {
  const range =
    String(req.query.range ?? "monthly").toLowerCase() === "yearly" ? "yearly" : "monthly";
  const { now, to, orderMatch } = parseDateWindow(req.query);
  const targetYear = (to ?? now).getFullYear();

  const thirtyDaysEnd = to ?? now;
  const thirtyDaysStart = new Date(thirtyDaysEnd.getTime() - 29 * 86_400_000);
  thirtyDaysStart.setHours(0, 0, 0, 0);

  const [periodPoints, dailyAgg] = await Promise.all([
    range === "yearly"
      ? Order.aggregate([
          { $match: orderMatch },
          {
            $group: {
              _id: { year: { $year: "$createdAt" } },
              sales: {
                $sum: {
                  $cond: [{ $in: ["$status", ["Cancelled", "Refunded"]] }, 0, "$total"],
                },
              },
              revenue: { $sum: "$total" },
              orders: { $sum: 1 },
            },
          },
          { $sort: { "_id.year": 1 } },
        ])
      : Order.aggregate([
          {
            $match: Object.keys(orderMatch).length
              ? orderMatch
              : {
                  createdAt: {
                    $gte: new Date(targetYear, 0, 1),
                    $lte: new Date(targetYear, 11, 31, 23, 59, 59, 999),
                  },
                },
          },
          {
            $group: {
              _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
              sales: {
                $sum: {
                  $cond: [{ $in: ["$status", ["Cancelled", "Refunded"]] }, 0, "$total"],
                },
              },
              revenue: { $sum: "$total" },
              orders: { $sum: 1 },
            },
          },
          { $sort: { "_id.year": 1, "_id.month": 1 } },
        ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysStart, $lte: thirtyDaysEnd } } },
      {
        $group: {
          _id: {
            y: { $year: "$createdAt" },
            m: { $month: "$createdAt" },
            d: { $dayOfMonth: "$createdAt" },
          },
          sales: {
            $sum: {
              $cond: [{ $in: ["$status", ["Cancelled", "Refunded"]] }, 0, "$total"],
            },
          },
          orders: { $sum: 1 },
        },
      },
      { $sort: { "_id.y": 1, "_id.m": 1, "_id.d": 1 } },
    ]),
  ]);

  let series = [];
  if (range === "yearly") {
    const map = new Map(periodPoints.map((pt) => [pt._id.year, pt]));
    series = Array.from({ length: 5 }, (_, idx) => {
      const yr = targetYear - 4 + idx;
      const hit = map.get(yr);
      return {
        name: String(yr),
        fullLabel: String(yr),
        sales: roundMoney(hit?.sales ?? 0),
        revenue: roundMoney(hit?.revenue ?? 0),
        orders: hit?.orders ?? 0,
      };
    });
  } else {
    const map = new Map(periodPoints.map((pt) => [`${pt._id.year}-${pt._id.month}`, pt]));
    series = MONTH_NAMES.map((name, idx) => {
      const m = idx + 1;
      const hit = map.get(`${targetYear}-${m}`);
      return {
        name,
        fullLabel: `${name} ${targetYear}`,
        sales: roundMoney(hit?.sales ?? 0),
        revenue: roundMoney(hit?.revenue ?? 0),
        orders: hit?.orders ?? 0,
      };
    });
  }

  const dailyMap = new Map(dailyAgg.map((d) => [`${d._id.y}-${d._id.m}-${d._id.d}`, d]));
  const dailySeries = Array.from({ length: 30 }, (_, i) => {
    const dt = new Date(thirtyDaysStart.getTime() + i * 86_400_000);
    const key = `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}`;
    const hit = dailyMap.get(key);
    return {
      name: `${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}`,
      sales: roundMoney(hit?.sales ?? 0),
      orders: hit?.orders ?? 0,
    };
  });

  ok(res, req, { range, series, dailySeries });
});

/**
 * GET /top-products?limit=5&from&to
 */
adminDashboardRouter.get("/top-products", ...guard, async (req, res) => {
  const limit = clampLimit(req.query.limit, 5, 20);
  const { orderMatch } = parseDateWindow(req.query);

  const [agg, catalogDocs] = await Promise.all([
    Order.aggregate([
      {
        $match: {
          ...orderMatch,
          status: { $nin: ["Cancelled", "Refunded"] },
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          name: { $first: "$items.name" },
          image: { $first: "$items.image" },
          unitsSold: { $sum: "$items.quantity" },
          revenue: { $sum: "$items.total" },
        },
      },
      { $sort: { unitsSold: -1, revenue: -1 } },
      { $limit: limit },
    ]),
    Product.find({ isActive: true })
      .populate("categoryId", "name")
      .populate("subcategoryId", "name")
      .sort({ soldCount: -1, isBestSeller: -1, createdAt: -1 })
      .limit(limit * 3)
      .lean(),
  ]);

  const prodMap = new Map(catalogDocs.map((p) => [String(p._id), p]));
  const items = agg.map((row) => {
    const prod = prodMap.get(String(row._id));
    const category = [prod?.categoryId?.name, prod?.subcategoryId?.name]
      .filter(Boolean)
      .join(" · ");
    const unitPrice = prod
      ? prod.discountedPrice > 0
        ? prod.discountedPrice
        : prod.regularPrice
      : row.unitsSold > 0
        ? roundMoney(row.revenue / row.unitsSold)
        : 0;
    return {
      id: String(row._id ?? ""),
      name: prod?.name ?? row.name,
      slug: prod?.slug ?? "",
      sku: prod?.sku ?? "",
      thumbnail: prod?.images?.[0] || row.image || "",
      category: category || "Apparel",
      unitsSold: row.unitsSold,
      price: unitPrice,
      revenue: roundMoney(row.revenue),
    };
  });

  if (items.length < limit) {
    const seen = new Set(items.map((i) => i.id));
    for (const prod of catalogDocs) {
      if (items.length >= limit) break;
      const id = String(prod._id);
      if (seen.has(id)) continue;
      seen.add(id);
      const category = [prod.categoryId?.name, prod.subcategoryId?.name]
        .filter(Boolean)
        .join(" · ");
      const unitPrice = prod.discountedPrice > 0 ? prod.discountedPrice : prod.regularPrice;
      items.push({
        id,
        name: prod.name,
        slug: prod.slug,
        sku: prod.sku,
        thumbnail: prod.images?.[0] ?? "",
        category: category || "Apparel",
        unitsSold: Number(prod.soldCount ?? 0),
        price: unitPrice,
        revenue: roundMoney(Number(prod.soldCount ?? 0) * unitPrice),
      });
    }
  }

  ok(
    res,
    req,
    items.slice(0, limit).map((item, idx) => ({ rank: idx + 1, ...item })),
  );
});

/**
 * GET /recent-orders?limit=5&from&to
 */
adminDashboardRouter.get("/recent-orders", ...guard, async (req, res) => {
  const limit = clampLimit(req.query.limit, 5, 25);
  const { orderMatch } = parseDateWindow(req.query);

  const orders = await Order.find(orderMatch).sort({ createdAt: -1 }).limit(limit).lean();
  const productIds = [
    ...new Set(
      orders.flatMap((o) =>
        (o.items ?? []).map((it) => String(it.productId ?? "")).filter(Boolean),
      ),
    ),
  ];
  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds } })
        .select("images")
        .lean()
    : [];
  const imageById = new Map(products.map((p) => [String(p._id), p.images?.[0] ?? ""]));

  const formatted = orders.map((order) => {
    const items = (order.items ?? []).map((it) => ({
      productId: String(it.productId ?? ""),
      name: it.name,
      quantity: Number(it.quantity ?? 1),
      price: Number(it.price ?? 0),
      total: Number(it.total ?? 0),
      size: it.size ?? "",
      color: it.color ?? "",
      image: it.image || imageById.get(String(it.productId ?? "")) || "",
    }));
    const itemCount = items.reduce((sum, it) => sum + it.quantity, 0);
    return {
      id: String(order._id),
      orderNumber: order.orderNumber,
      customer: {
        name: order.customer?.name || "Guest Customer",
        email: order.customer?.email || "",
        avatar: "",
      },
      items,
      itemCount,
      amount: roundMoney(order.total),
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt,
    };
  });

  ok(res, req, formatted);
});

/**
 * GET /low-stock?limit=5
 */
adminDashboardRouter.get("/low-stock", ...guard, async (req, res) => {
  const limit = clampLimit(req.query.limit, 5, 25);
  const products = await Product.find({ isActive: true })
    .select("name sku slug images hasVariants variants stock lowStockThreshold")
    .lean();

  const evaluated = products.map((p) => {
    const threshold = Number(p.lowStockThreshold ?? 5);
    const totalStock = p.hasVariants
      ? (p.variants ?? []).reduce((s, v) => s + Number(v.stock ?? 0), 0)
      : Number(p.stock ?? 0);
    const minStock =
      p.hasVariants && p.variants?.length
        ? Math.min(...p.variants.map((v) => Number(v.stock ?? 0)))
        : totalStock;
    const isCritical = minStock <= threshold;
    return {
      id: String(p._id),
      name: p.name,
      sku: p.sku,
      slug: p.slug,
      thumbnail: p.images?.[0] ?? "",
      stockLeft: minStock,
      totalStock,
      threshold,
      isCritical,
    };
  });

  const critical = evaluated
    .filter((item) => item.isCritical)
    .sort((a, b) => a.stockLeft - b.stockLeft);

  ok(res, req, critical.slice(0, limit));
});

/**
 * GET /order-status-breakdown?from&to
 */
adminDashboardRouter.get("/order-status-breakdown", ...guard, async (req, res) => {
  const { orderMatch } = parseDateWindow(req.query);
  const [statusAgg, paymentAgg] = await Promise.all([
    Order.aggregate([
      { $match: orderMatch },
      { $group: { _id: "$status", count: { $sum: 1 }, amount: { $sum: "$total" } } },
    ]),
    Order.aggregate([
      { $match: orderMatch },
      { $group: { _id: "$paymentMethod", count: { $sum: 1 }, amount: { $sum: "$total" } } },
    ]),
  ]);

  const byStatus = new Map(statusAgg.map((s) => [s._id, s]));
  const countOf = (...names) =>
    names.reduce((acc, n) => acc + Number(byStatus.get(n)?.count ?? 0), 0);

  const statusBreakdown = [
    {
      name: "Pending",
      value: countOf("Order Placed", "Order Confirmed"),
      color: "#F59E0B",
      filterStatus: "Order Placed",
    },
    {
      name: "Processing",
      value: countOf("Processing", "Packed"),
      color: "#3B82F6",
      filterStatus: "Processing",
    },
    {
      name: "Shipped",
      value: countOf("Shipped", "Out for Delivery"),
      color: "#6366F1",
      filterStatus: "Shipped",
    },
    { name: "Completed", value: countOf("Delivered"), color: "#10B981", filterStatus: "Delivered" },
    { name: "Cancelled", value: countOf("Cancelled"), color: "#EF4444", filterStatus: "Cancelled" },
    {
      name: "Returns / Refunded",
      value: countOf("Return Requested", "Refunded"),
      color: "#F97316",
      filterStatus: "Refunded",
    },
  ];

  const paymentColors = {
    razorpay: "#4F46E5",
    stripe: "#6366F1",
    paypal: "#0EA5E9",
    cod: "#10B981",
    "bank-transfer": "#F59E0B",
  };

  const paymentMethods = paymentAgg.map((pm) => {
    const key = String(pm._id || "cod").toLowerCase();
    return {
      name: key.toUpperCase(),
      value: pm.count,
      amount: roundMoney(pm.amount),
      color: paymentColors[key] ?? "#8B5CF6",
    };
  });

  ok(res, req, { statusBreakdown, paymentMethods });
});

/**
 * GET /category-sales?from&to
 */
adminDashboardRouter.get("/category-sales", ...guard, async (req, res) => {
  const { orderMatch } = parseDateWindow(req.query);
  const [categories, products, orderItemsAgg] = await Promise.all([
    Category.find({ parentId: null, isActive: true }).select("name slug").lean(),
    Product.find({ isActive: true })
      .select("categoryId soldCount regularPrice discountedPrice")
      .lean(),
    Order.aggregate([
      {
        $match: {
          ...orderMatch,
          status: { $nin: ["Cancelled", "Refunded"] },
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          units: { $sum: "$items.quantity" },
          sales: { $sum: "$items.total" },
        },
      },
    ]),
  ]);

  const catById = new Map(
    categories.map((c) => [
      String(c._id),
      { id: String(c._id), name: c.name, slug: c.slug, sales: 0, units: 0, productsCount: 0 },
    ]),
  );
  const prodCatMap = new Map();
  for (const p of products) {
    const cid = String(p.categoryId ?? "");
    prodCatMap.set(String(p._id), cid);
    if (catById.has(cid)) {
      catById.get(cid).productsCount += 1;
    }
  }

  for (const row of orderItemsAgg) {
    const cid = prodCatMap.get(String(row._id ?? ""));
    if (cid && catById.has(cid)) {
      const bucket = catById.get(cid);
      bucket.units += Number(row.units ?? 0);
      bucket.sales = roundMoney(bucket.sales + Number(row.sales ?? 0));
    }
  }

  ok(res, req, [...catById.values()]);
});

/**
 * GET /search?q=...
 * Global topbar search across orders, products, and customers (RBAC-filtered)
 */
adminDashboardRouter.get("/search", ...guard, async (req, res) => {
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
      ? Product.find({ $or: [{ name: rx }, { sku: rx }, { slug: rx }] })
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
          .select("name email totalSpent status")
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
