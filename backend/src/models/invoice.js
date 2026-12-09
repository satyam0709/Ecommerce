import { Schema, model } from "mongoose";

const invoiceAddressSchema = new Schema(
  {
    fullName: { type: String, default: "" },
    phone: { type: String, default: "" },
    line1: { type: String, default: "" },
    line2: { type: String, default: "" },
    city: { type: String, default: "" },
    state: { type: String, default: "" },
    postalCode: { type: String, default: "" },
    country: { type: String, default: "" },
  },
  { _id: false },
);

const invoiceItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    name: { type: String, required: true },
    sku: { type: String, default: "" },
    variantSku: { type: String, default: "" },
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    hsnCode: { type: String, default: "" },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    discount: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
  },
  { _id: false },
);

const invoiceSchema = new Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    orderNumber: { type: String, required: true, index: true },
    issuedAt: { type: Date, required: true, index: true },
    seller: {
      name: { type: String, required: true },
      address: { type: String, default: "" },
      email: { type: String, default: "" },
      phone: { type: String, default: "" },
      gstin: { type: String, default: "" },
      logoPath: { type: String, default: "" },
    },
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      mobile: { type: String, default: "" },
    },
    billingAddress: { type: invoiceAddressSchema, required: true },
    shippingAddress: { type: invoiceAddressSchema, required: true },
    items: { type: [invoiceItemSchema], default: [] },
    currency: { type: String, required: true, default: "INR" },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: "" },
    shippingCharges: { type: Number, default: 0, min: 0 },
    taxBreakdown: {
      taxableAmount: { type: Number, default: 0 },
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
      igst: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, default: "" },
    paymentProvider: { type: String, default: "" },
    paymentChannel: { type: String, default: "" },
    paymentReference: { type: String, default: "" },
    paymentStatus: { type: String, default: "pending" },
  },
  { timestamps: true },
);
invoiceSchema.index({ userId: 1, issuedAt: -1 });
invoiceSchema.index({ issuedAt: -1, _id: -1 });

const invoiceCounterSchema = new Schema(
  {
    year: { type: Number, required: true, unique: true },
    sequence: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

export const Invoice = model("Invoice", invoiceSchema);
export const InvoiceCounter = model("InvoiceCounter", invoiceCounterSchema);
