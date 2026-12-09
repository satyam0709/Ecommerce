import { AppError } from "../lib/AppError.js";
import { Invoice, InvoiceCounter, Order, Payment } from "../models/index.js";
import { Setting } from "../models/system.js";
import { inTransaction } from "./transaction.js";

function sellerSnapshot(site = {}) {
  return {
    name: String(site.name ?? "Loom & Line"),
    address: String(site.address ?? ""),
    email: String(site.email ?? ""),
    phone: String(site.phone ?? ""),
    gstin: String(site.gstin ?? site.gstNumber ?? ""),
    logoPath: String(site.logo ?? ""),
  };
}

function addressSnapshot(address = {}) {
  return {
    fullName: String(address.fullName ?? ""),
    phone: String(address.phone ?? ""),
    line1: String(address.line1 ?? ""),
    line2: String(address.line2 ?? ""),
    city: String(address.city ?? ""),
    state: String(address.state ?? ""),
    postalCode: String(address.postalCode ?? ""),
    country: String(address.country ?? ""),
  };
}

export function buildInvoiceSnapshot(order, { invoiceNumber, issuedAt, site } = {}) {
  const source = typeof order.toObject === "function" ? order.toObject() : order;
  return {
    invoiceNumber,
    orderId: source._id,
    userId: source.userId ?? null,
    orderNumber: String(source.orderNumber),
    issuedAt,
    seller: sellerSnapshot(site),
    customer: {
      name: String(source.customer?.name ?? ""),
      email: String(source.customer?.email ?? ""),
      mobile: String(source.customer?.mobile ?? ""),
    },
    billingAddress: addressSnapshot(source.billingAddress),
    shippingAddress: addressSnapshot(source.shippingAddress),
    items: (source.items ?? []).map((item) => ({
      productId: item.productId ?? null,
      name: String(item.name ?? ""),
      sku: String(item.sku ?? ""),
      variantSku: String(item.variantSku ?? ""),
      size: String(item.size ?? ""),
      color: String(item.color ?? ""),
      hsnCode: String(item.hsnCode ?? ""),
      price: Number(item.price ?? 0),
      quantity: Number(item.quantity ?? 0),
      discount: Number(item.discount ?? 0),
      tax: Number(item.tax ?? 0),
      total: Number(item.total ?? 0),
    })),
    currency: String(source.currency ?? "INR"),
    subtotal: Number(source.subtotal ?? 0),
    discount: Number(source.discount ?? 0),
    couponCode: String(source.couponCode ?? ""),
    shippingCharges: Number(source.shippingCharges ?? 0),
    taxBreakdown: {
      taxableAmount: Number(source.taxBreakdown?.taxableAmount ?? 0),
      cgst: Number(source.taxBreakdown?.cgst ?? 0),
      sgst: Number(source.taxBreakdown?.sgst ?? 0),
      igst: Number(source.taxBreakdown?.igst ?? 0),
      total: Number(source.taxBreakdown?.total ?? 0),
    },
    total: Number(source.total ?? 0),
    paymentMethod: String(source.paymentMethod ?? ""),
    paymentProvider: String(source.paymentMethod ?? ""),
    paymentStatus: String(source.paymentStatus ?? "pending"),
  };
}

async function allocateInvoiceNumber(session, issuedAt) {
  const year = issuedAt.getUTCFullYear();
  const counter = await InvoiceCounter.findOneAndUpdate(
    { year },
    { $inc: { sequence: 1 } },
    { upsert: true, returnDocument: "after", session },
  );
  return `LL-INV-${year}-${String(counter.sequence).padStart(6, "0")}`;
}

export async function persistInvoiceForOrder(order, { session, site } = {}) {
  if (!session) {
    throw new Error("Invoice creation requires the order transaction session");
  }
  const existing = await Invoice.findOne({ orderId: order._id }).session(session);
  if (existing) {
    return existing;
  }

  const issuedAt = new Date();
  const invoiceNumber = order.invoiceNumber || (await allocateInvoiceNumber(session, issuedAt));
  const [invoice] = await Invoice.create(
    [buildInvoiceSnapshot(order, { invoiceNumber, issuedAt, site })],
    { session },
  );
  if (order.invoiceNumber !== invoiceNumber) {
    order.invoiceNumber = invoiceNumber;
    await order.save({ session });
  }
  return invoice;
}

export async function ensureInvoiceForOrder(orderId) {
  let invoice = await Invoice.findOne({ orderId }).lean();
  if (!invoice) {
    invoice = await inTransaction(async (session) => {
      const order = await Order.findById(orderId).session(session);
      if (!order) {
        throw AppError.notFound("Order not found");
      }
      const existing = await Invoice.findOne({ orderId }).session(session);
      if (existing) {
        return existing.toObject();
      }
      const setting = await Setting.findOne({ key: "site" }).session(session).lean();
      return (
        await persistInvoiceForOrder(order, { session, site: setting?.value ?? {} })
      ).toObject();
    });
  }

  const [order, payment] = await Promise.all([
    Order.findById(invoice.orderId).select("paymentMethod paymentStatus").lean(),
    Payment.findOne({ orderId: invoice.orderId })
      .select("provider providerOrderId providerPaymentId method status")
      .sort({ createdAt: -1 })
      .lean(),
  ]);
  const currentPayment = {
    paymentMethod: order?.paymentMethod ?? invoice.paymentMethod,
    paymentProvider: payment?.provider ?? invoice.paymentProvider ?? "",
    paymentChannel: payment?.method ?? invoice.paymentChannel ?? "",
    paymentReference:
      payment?.providerPaymentId || payment?.providerOrderId || invoice.paymentReference || "",
    paymentStatus: order?.paymentStatus ?? invoice.paymentStatus,
  };
  if (Object.entries(currentPayment).some(([key, value]) => invoice[key] !== value)) {
    await Invoice.updateOne({ _id: invoice._id }, { $set: currentPayment });
  }
  return {
    ...invoice,
    ...currentPayment,
  };
}
