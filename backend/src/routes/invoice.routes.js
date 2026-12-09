import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/AppError.js";
import { okList, paginationFrom } from "../lib/http.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { Invoice, Order } from "../models/index.js";
import { createInvoicePdf } from "../services/invoice-pdf.js";
import { ensureInvoiceForOrder } from "../services/invoices.js";
import { renderInvoiceHtml } from "../services/invoice-template.js";
import { validate } from "../middleware/validate.js";

export const invoiceRouter = Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function dateBound(value, endOfDay = false) {
  if (typeof value !== "string" || !value) {
    return undefined;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw AppError.badRequest("Invoice date filter is invalid");
  }
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/u.test(value)) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
}

invoiceRouter.get("/", requireAuth, requirePermission("orders", "view"), async (req, res) => {
  const filter = {};
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const search = new RegExp(escapeRegex(req.query.search.trim().slice(0, 100)), "i");
    filter.$or = [
      { orderNumber: search },
      { invoiceNumber: search },
      { "customer.name": search },
      { "customer.email": search },
    ];
  }
  if (typeof req.query.paymentStatus === "string" && req.query.paymentStatus !== "all") {
    filter.paymentStatus = req.query.paymentStatus;
  }
  const from = dateBound(req.query.from);
  const to = dateBound(req.query.to, true);
  if (from || to) {
    filter.createdAt = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  }

  const pagination = paginationFrom(req);
  const [orders, total] = await Promise.all([
    Order.find(filter).sort(pagination.sort).skip(pagination.skip).limit(pagination.limit).lean(),
    Order.countDocuments(filter),
  ]);
  const invoices = [];
  for (const order of orders) {
    invoices.push(await ensureInvoiceForOrder(order._id));
  }
  okList(res, req, invoices, total, pagination);
});

invoiceRouter.get(
  "/:id.pdf",
  requireAuth,
  requirePermission("orders", "view"),
  validate({ params: z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }) }),
  async (req, res) => {
    const invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) {
      throw AppError.notFound("Invoice not found");
    }
    const currentInvoice = await ensureInvoiceForOrder(invoice.orderId);
    const pdf = await createInvoicePdf({
      ...invoice,
      ...currentInvoice,
    });
    res.status(200);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${invoice.invoiceNumber}.pdf"`);
    res.setHeader("Cache-Control", "private, no-store");
    res.send(pdf);
  },
);

invoiceRouter.get(
  "/:id",
  requireAuth,
  requirePermission("orders", "view"),
  validate({ params: z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }) }),
  async (req, res) => {
    const invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) {
      throw AppError.notFound("Invoice not found");
    }
    const currentInvoice = await ensureInvoiceForOrder(invoice.orderId);
    res.status(200);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");
    res.send(await renderInvoiceHtml({ ...invoice, ...currentInvoice }));
  },
);
