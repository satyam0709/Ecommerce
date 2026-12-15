import { Router } from "express";
import { z } from "zod";
import { crudRouter } from "../lib/crud.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { AppError } from "../lib/AppError.js";
import { emitPublic, emitToPermission } from "../lib/realtime.js";
import { logActivity } from "../lib/activity.js";
import { storeMany } from "../lib/upload.js";
import { requireAuth, requireAdmin, requirePermission, optionalAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { renderTemplate, sendTemplatedMail } from "../lib/mailer.js";
import { encryptSecret, isEncryptedSecret } from "../lib/secrets.js";
import { Banner, ContactMessage, NewsletterSubscriber, Page } from "../models/content.js";
import { Brand, Category, Product } from "../models/catalog.js";
import {
  EmailTemplate,
  Notification,
  Redirect,
  SearchLog,
  Setting,
  TaxRate,
} from "../models/system.js";
const admin = [requireAuth, requireAdmin];
export const DEFAULT_SETTINGS = {
  site: {
    name: "Loom & Line",
    tagline: "Considered clothing for everyday life",
    description: "Modern essentials, responsibly made.",
    announcement: "The new season collection is taking shape.",
    logo: "",
    favicon: "",
    email: "hello@loomandline.local",
    phone: "+91 98765 43210",
    address: "New Delhi, India",
    currency: "INR",
    currencySymbol: "₹",
    timezone: "Asia/Kolkata",
    dateFormat: "DD/MM/YYYY",
    language: "en",
    facebook: "",
    instagram: "",
    twitter: "",
    youtube: "",
    adminEmail: "",
    maintenanceMode: false,
  },
  tax: { gstNumber: "", state: "Delhi", inclusive: false, defaultRate: 5 },
  shipping: { freeShippingThreshold: 999, defaultCharge: 49 },
  smtp: { host: "", port: 587, user: "", password: "", from: "no-reply@loomandline.local" },
  seo: { title: "Loom & Line", description: "Clothing e-commerce", canonical: "" },
  ticker: {
    enabled: true,
    text: "NEW SEASON • UP TO 30% OFF • SHOP NOW • SALE • FREE DELIVERY ON ORDERS OVER ₹999",
    bgColor: "#b5472b",
    textColor: "#ffffff",
    accentColor: "#c9993f",
    linkLabel: "SHOP NOW",
    linkUrl: "/shop?discounted=true",
    direction: "rtl",
    speedSeconds: 26,
  },
};
export async function ensureSettings() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await Setting.updateOne(
      { key },
      { $setOnInsert: { key, value, group: key } },
      { upsert: true },
    );
  }
  const smtp = await Setting.findOne({ key: "smtp" });
  if (smtp?.value?.password && !isEncryptedSecret(smtp.value.password)) {
    smtp.value.password = encryptSecret(smtp.value.password);
    await smtp.save();
  }
}
/* --------------------------------- Banners -------------------------------- */
export const bannerRouter = Router();
bannerRouter.get("/", async (req, res) => {
  const filter = { isActive: true };
  if (req.query.admin !== "true") {
    filter.$and = [
      { $or: [{ startAt: null }, { startAt: { $lte: new Date() } }] },
      { $or: [{ endAt: null }, { endAt: { $gte: new Date() } }] },
    ];
  }
  const items = await Banner.find(filter).sort({ displayOrder: 1, createdAt: -1 }).lean();
  ok(res, req, items);
});
bannerRouter.use(
  "/",
  ...admin,
  crudRouter({
    model: Banner,
    module: "banners",
    middleware: [],
    searchFields: ["title", "description"],
    beforeCreate: async (data) => ({
      ...data,
      desktopImage: (await storeMany([data.desktopImage], "banner"))[0] ?? "",
      mobileImage: (await storeMany([data.mobileImage], "banner-mobile"))[0] ?? "",
    }),
    beforeUpdate: async (data) => {
      const result = { ...data };
      if (String(result.desktopImage ?? "").startsWith("data:")) {
        result.desktopImage = (await storeMany([result.desktopImage], "banner"))[0] ?? "";
      }
      if (String(result.mobileImage ?? "").startsWith("data:")) {
        result.mobileImage = (await storeMany([result.mobileImage], "banner-mobile"))[0] ?? "";
      }
      return result;
    },
  }),
);
/* ---------------------------------- Pages --------------------------------- */
export const pageRouter = Router();
pageRouter.get("/", async (req, res) => {
  const filter = {};
  if (req.query.isActive !== "false") {
    filter.isActive = true;
  }
  const items = await Page.find(filter).sort({ title: 1 }).lean();
  ok(res, req, items);
});
pageRouter.get("/:slug", async (req, res) => {
  const page = await Page.findOne({ slug: req.params.slug, isActive: true }).lean();
  if (!page) {
    throw AppError.notFound("Page not found");
  }
  ok(res, req, page);
});
pageRouter.use(
  "/",
  ...admin,
  crudRouter({
    model: Page,
    module: "pages",
    middleware: [],
    beforeCreate: (data) => ({
      ...data,
      slug:
        data.slug ||
        String(data.title)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
    }),
    searchFields: ["title", "slug", "content"],
  }),
);
/* -------------------------------- Newsletter ------------------------------ */
export const newsletterRouter = Router();
newsletterRouter.post(
  "/subscribe",
  validate({ body: z.object({ email: z.email() }) }),
  async (req, res) => {
    const subscriber = await NewsletterSubscriber.findOneAndUpdate(
      { email: req.body.email.toLowerCase() },
      { $set: { status: "subscribed" } },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    ok(res, req, { email: subscriber.email }, "Subscribed successfully");
  },
);
newsletterRouter.use(
  "/",
  ...admin,
  crudRouter({
    model: NewsletterSubscriber,
    module: "newsletter",
    middleware: [],
    searchFields: ["email"],
    defaultSort: { createdAt: -1 },
  }),
);
/* ------------------------------ Contact messages -------------------------- */
export const contactRouter = Router();
contactRouter.post(
  "/",
  optionalAuth,
  validate({
    body: z.object({
      name: z.string().min(2),
      email: z.email(),
      phone: z.string().max(20).default(""),
      subject: z.string().max(160).default(""),
      message: z.string().min(5),
    }),
  }),
  async (req, res) => {
    const message = await ContactMessage.create({
      ...req.body,
      userId: req.user?.id ?? null,
    });
    emitToPermission("contact:view", "contact:created", {
      messageId: String(message._id),
      name: message.name,
      subject: message.subject ?? "",
    });
    ok(res, req, { id: message._id }, "Message received", 201);
  },
);
contactRouter.get("/", ...admin, requirePermission("contact", "view"), async (req, res) => {
  const filter = {};
  if (req.query.status && req.query.status !== "all") {
    filter.status = req.query.status;
  }
  if (req.query.search) {
    const pattern = new RegExp(
      String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
    filter.$or = [
      { name: pattern },
      { email: pattern },
      { subject: pattern },
      { message: pattern },
    ];
  }
  const pagination = paginationFrom(req);
  const [items, total] = await Promise.all([
    ContactMessage.find(filter)
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    ContactMessage.countDocuments(filter),
  ]);
  okList(res, req, items, total, pagination);
});
contactRouter.patch(
  "/:id",
  ...admin,
  requirePermission("contact", "update"),
  validate({
    body: z.object({
      status: z.enum(["new", "read", "replied", "archived"]),
    }),
  }),
  async (req, res) => {
    const message = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { returnDocument: "after" },
    );
    if (!message) {
      throw AppError.notFound("Message not found");
    }
    ok(res, req, message, "Message updated");
  },
);
contactRouter.delete("/:id", ...admin, requirePermission("contact", "delete"), async (req, res) => {
  await ContactMessage.findByIdAndDelete(req.params.id);
  ok(res, req, { id: req.params.id }, "Message deleted");
});
/* ---------------------------------- Search -------------------------------- */
export const searchRouter = Router();
searchRouter.get("/", optionalAuth, async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const suggest = req.query.suggest === "true";
  if (!q) {
    const recent = await SearchLog.find({ userId: req.user?.id ?? null })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();
    ok(res, req, {
      products: [],
      categories: [],
      brands: [],
      recent: recent.map((item) => item.query),
    });
    return;
  }
  const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const [products, categories, brands] = await Promise.all([
    Product.find({
      isActive: true,
      $or: [{ name: regex }, { sku: regex }, { tags: regex }, { shortDescription: regex }],
    })
      .limit(24)
      .lean(),
    Category.find({ isActive: true, name: regex }).limit(8).lean(),
    Brand.find({ isActive: true, name: regex }).limit(8).lean(),
  ]);
  if (!suggest) {
    await SearchLog.create({
      query: q,
      userId: req.user?.id ?? null,
      resultsCount: products.length,
    });
  }
  const recent = await SearchLog.find({ userId: req.user?.id ?? null })
    .sort({ createdAt: -1 })
    .limit(6)
    .lean();
  ok(res, req, {
    products,
    categories,
    brands,
    recent: [...new Set(recent.map((item) => item.query))],
    suggestion: products.length === 0 ? "Try a product name, SKU, category or brand." : null,
  });
});
/* --------------------------------- Settings ------------------------------- */
const tickerSchema = z.object({
  enabled: z.boolean(),
  text: z
    .string()
    .trim()
    .min(1, "Ticker message is required")
    .max(280, "Ticker message must be 280 characters or fewer")
    .transform((s) => s.replace(/[<>]/g, "")),
  bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Valid 6-digit hex background color required"),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Valid 6-digit hex text color required"),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Valid 6-digit hex accent color required"),
  linkLabel: z.string().trim().max(40).optional().default(""),
  linkUrl: z
    .string()
    .trim()
    .max(200)
    .optional()
    .default("")
    .refine(
      (v) => !v || v.startsWith("/") || /^https?:\/\//i.test(v),
      "Link URL must be a relative path or http(s) URL",
    ),
  direction: z.enum(["rtl", "ltr"]).default("rtl"),
  speedSeconds: z.coerce.number().int().min(10).max(60).default(26),
});

export const settingsRouter = Router();
settingsRouter.get("/", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  const publicFields = {
    site: [
      "name",
      "tagline",
      "description",
      "announcement",
      "logo",
      "favicon",
      "email",
      "phone",
      "address",
      "currency",
      "currencySymbol",
      "timezone",
      "dateFormat",
      "language",
      "facebook",
      "instagram",
      "twitter",
      "youtube",
    ],
    shipping: ["freeShippingThreshold", "defaultCharge"],
    seo: ["title", "description", "canonical"],
    ticker: [
      "enabled",
      "text",
      "bgColor",
      "textColor",
      "accentColor",
      "linkLabel",
      "linkUrl",
      "direction",
      "speedSeconds",
    ],
  };
  const records = await Setting.find({ key: { $in: Object.keys(publicFields) } }).lean();
  const result = {};
  for (const record of records) {
    const allowed = publicFields[record.key];
    if (record.value && typeof record.value === "object") {
      result[record.key] = Object.fromEntries(
        allowed
          .filter((key) => Object.hasOwn(record.value, key))
          .map((key) => [key, record.value[key]]),
      );
    }
  }
  result.ticker = {
    ...DEFAULT_SETTINGS.ticker,
    ...(result.ticker && typeof result.ticker === "object" ? result.ticker : {}),
  };
  ok(res, req, result);
});
settingsRouter.get("/admin", ...admin, requirePermission("settings", "view"), async (req, res) => {
  const records = await Setting.find().lean();
  const result = {};
  for (const record of records) {
    result[record.key] = record.value;
  }
  if (result.smtp && typeof result.smtp === "object") {
    result.smtp = {
      ...result.smtp,
      passwordConfigured: Boolean(result.smtp.password),
      password: "",
    };
  }
  ok(res, req, result);
});
settingsRouter.get("/ticker", async (req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  const record = await Setting.findOne({ key: "ticker" }).lean();
  const value = {
    ...DEFAULT_SETTINGS.ticker,
    ...(record?.value && typeof record.value === "object" ? record.value : {}),
  };
  ok(res, req, value);
});
settingsRouter.patch(
  "/ticker",
  ...admin,
  requirePermission("banners", "update"),
  validate({ body: tickerSchema }),
  async (req, res) => {
    const value = req.body;
    const setting = await Setting.findOneAndUpdate(
      { key: "ticker" },
      { $set: { value, group: "ticker" } },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    const saved = { ...DEFAULT_SETTINGS.ticker, ...(setting.value ?? {}) };
    await logActivity(req, {
      action: "update",
      module: "banners",
      entityId: String(setting._id),
      details: { key: "ticker", enabled: saved.enabled, text: saved.text },
    });
    emitPublic("ticker:updated", saved);
    ok(res, req, saved, "Top ticker saved");
  },
);
settingsRouter.patch(
  "/:key",
  ...admin,
  requirePermission("settings", "update"),
  validate({ body: z.object({ value: z.unknown(), group: z.string().optional() }) }),
  async (req, res) => {
    let value = req.body.value;
    if (req.params.key === "smtp" && req.body.value && typeof req.body.value === "object") {
      const current = await Setting.findOne({ key: "smtp" }).lean();
      const password = String(req.body.value.password ?? "");
      value = {
        ...req.body.value,
        password: password ? encryptSecret(password) : (current?.value?.password ?? ""),
      };
    }
    const setting = await Setting.findOneAndUpdate(
      { key: req.params.key },
      { $set: { value, ...(req.body.group ? { group: req.body.group } : {}) } },
      { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    const result = setting.toObject();
    if (result.key === "smtp" && result.value && typeof result.value === "object") {
      result.value = {
        ...result.value,
        passwordConfigured: Boolean(result.value.password),
        password: "",
      };
    }
    emitPublic("settings:updated", { key: req.params.key });
    if (req.params.key === "ticker") {
      emitPublic("ticker:updated", { ...DEFAULT_SETTINGS.ticker, ...(result.value ?? {}) });
    }
    ok(res, req, result, "Settings saved");
  },
);
settingsRouter.post(
  "/reset/:key",
  ...admin,
  requirePermission("settings", "update"),
  async (req, res) => {
    const defaults = DEFAULT_SETTINGS[String(req.params.key)];
    if (!defaults) {
      throw AppError.notFound("Unknown settings group");
    }
    await Setting.findOneAndUpdate({ key: req.params.key }, { value: defaults }, { upsert: true });
    if (req.params.key === "ticker") {
      emitPublic("ticker:updated", defaults);
    }
    ok(res, req, defaults, "Settings reset to defaults");
  },
);
/* ----------------------------------- Tax ---------------------------------- */
export const taxRouter = Router();
taxRouter.get("/", ...admin, requirePermission("taxes", "view"), (req, res) =>
  listCrud(req, res, TaxRate, ["name", "hsnCodes"]),
);
async function listCrud(req, res, model, searchFields) {
  const pagination = paginationFrom(req);
  const filter = {};
  if (req.query.search && searchFields.length) {
    filter.$or = searchFields.map((field) => ({
      [field]: { $regex: String(req.query.search), $options: "i" },
    }));
  }
  const [items, total] = await Promise.all([
    model.find(filter).sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).lean(),
    model.countDocuments(filter),
  ]);
  okList(res, req, items, total, pagination);
}
taxRouter.use(
  "/",
  ...admin,
  crudRouter({
    model: TaxRate,
    module: "taxes",
    middleware: [],
    searchFields: ["name", "hsnCodes"],
  }),
);
/* -------------------------------- Redirects ------------------------------- */
export const redirectRouter = Router();
redirectRouter.get("/lookup/:from", async (req, res) => {
  const item = await Redirect.findOne({ from: req.params.from, isActive: true }).lean();
  ok(res, req, item);
});
redirectRouter.use(
  "/",
  ...admin,
  crudRouter({ model: Redirect, module: "seo", middleware: [], searchFields: ["from", "to"] }),
);
/* ------------------------------ Email templates --------------------------- */
export const emailTemplateRouter = Router();
emailTemplateRouter.use(
  "/",
  ...admin,
  crudRouter({
    model: EmailTemplate,
    module: "notifications",
    middleware: [],
    searchFields: ["key", "subject"],
  }),
);
emailTemplateRouter.post(
  "/preview/:key",
  ...admin,
  requirePermission("notifications", "view"),
  validate({ body: z.object({ values: z.record(z.string(), z.unknown()).default({}) }) }),
  async (req, res) => {
    const rendered = await renderTemplate(String(req.params.key), {
      ...req.body.values,
      name: "Preview",
    });
    ok(res, req, rendered);
  },
);
/* ------------------------------- Notifications ---------------------------- */
export const notificationRouter = Router();
notificationRouter.get(
  "/",
  ...admin,
  requirePermission("notifications", "view"),
  async (req, res) => {
    const pagination = paginationFrom(req);
    const filter = {};
    if (req.query.type && req.query.type !== "all") {
      filter.type = req.query.type;
    }
    const [items, total] = await Promise.all([
      Notification.find(filter)
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Notification.countDocuments(filter),
    ]);
    okList(res, req, items, total, pagination);
  },
);
notificationRouter.post(
  "/test",
  ...admin,
  requirePermission("notifications", "create"),
  validate({ body: z.object({ to: z.email(), type: z.string().default("verification") }) }),
  async (req, res) => {
    await sendTemplatedMail(
      req.body.type,
      req.body.to,
      {
        name: "Test User",
        otp: "123456",
      },
      "",
      { strict: true },
    );
    ok(res, req, { sent: true }, "Test email sent");
  },
);
