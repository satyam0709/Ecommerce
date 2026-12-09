import { Schema, model } from "mongoose";
export const ORDER_STATUSES = [
  "Order Placed",
  "Order Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
  "Return Requested",
  "Refunded",
];
const cartItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantSku: { type: String, default: "" },
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 1, default: 1 },
  },
  { _id: true },
);
const cartSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    sessionId: { type: String, default: "", index: true },
    items: { type: [cartItemSchema], default: [] },
    couponCode: { type: String, default: "" },
  },
  { timestamps: true },
);
export const Cart = model("Cart", cartSchema);
const wishlistSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    items: {
      type: [
        {
          productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
          variantSku: { type: String, default: "" },
          addedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);
export const Wishlist = model("Wishlist", wishlistSchema);
const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    description: { type: String, default: "" },
    type: { type: String, enum: ["fixed", "percent"], default: "percent" },
    value: { type: Number, required: true, min: 0 },
    minCartAmount: { type: Number, default: 0 },
    maxDiscount: { type: Number, default: 0 },
    productIds: { type: [Schema.Types.ObjectId], ref: "Product", default: [] },
    categoryIds: { type: [Schema.Types.ObjectId], ref: "Category", default: [] },
    customerIds: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    usageLimit: { type: Number, default: 0 },
    perCustomerLimit: { type: Number, default: 0 },
    usedCount: { type: Number, default: 0 },
    expiresAt: { type: Date, default: null },
    firstOrderOnly: { type: Boolean, default: false },
    freeShipping: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const Coupon = model("Coupon", couponSchema);
const couponRedemptionSchema = new Schema(
  {
    couponId: { type: Schema.Types.ObjectId, ref: "Coupon", required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    customerKey: { type: String, required: true, index: true },
    status: { type: String, enum: ["reserved", "redeemed", "released"], default: "reserved" },
    discount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);
couponRedemptionSchema.index({ couponId: 1, customerKey: 1, status: 1 });
export const CouponRedemption = model("CouponRedemption", couponRedemptionSchema);
const orderAddressSchema = new Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: "" },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, default: "India" },
  },
  { _id: false },
);
const orderItemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    image: { type: String, default: "" },
    sku: { type: String, default: "" },
    variantSku: { type: String, default: "" },
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    hsnCode: { type: String, default: "" },
    total: { type: Number, required: true },
    returnStatus: { type: String, default: "" },
  },
  { _id: true },
);
const orderTimelineSchema = new Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: "" },
    location: { type: String, default: "" },
    at: { type: Date, default: Date.now },
    by: { type: String, default: "system" },
  },
  { _id: true },
);
const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    invoiceNumber: { type: String, default: "" },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      mobile: { type: String, default: "" },
    },
    items: { type: [orderItemSchema], default: [] },
    shippingAddress: { type: orderAddressSchema, required: true },
    billingAddress: { type: orderAddressSchema, required: true },
    shippingMethodId: { type: Schema.Types.ObjectId, ref: "ShippingMethod", default: null },
    shippingCharges: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    couponCode: { type: String, default: "" },
    couponId: { type: Schema.Types.ObjectId, ref: "Coupon", default: null },
    taxBreakdown: {
      taxableAmount: { type: Number, default: 0 },
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
      igst: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    total: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    paymentMethod: { type: String, default: "cod" },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded", "partially-refunded"],
      default: "pending",
      index: true,
    },
    paymentId: { type: Schema.Types.ObjectId, ref: "Payment", default: null },
    status: { type: String, enum: ORDER_STATUSES, default: "Order Placed", index: true },
    timeline: { type: [orderTimelineSchema], default: [] },
    internalNotes: { type: [String], default: [] },
    trackingNumber: { type: String, default: "" },
    courierName: { type: String, default: "" },
    trackingUrl: { type: String, default: "" },
    deliveredAt: { type: Date, default: null },
    stockDeducted: { type: Boolean, default: false },
    stockReserved: { type: Boolean, default: false },
    stockReservationExpiresAt: { type: Date, default: null },
    soldCountApplied: { type: Boolean, default: false },
  },
  { timestamps: true },
);
orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
export const Order = model("Order", orderSchema);
const refundSchema = new Schema(
  {
    amount: { type: Number, required: true },
    reason: { type: String, default: "" },
    status: { type: String, enum: ["pending", "processed", "failed"], default: "pending" },
    reference: { type: String, default: "" },
    returnRequestId: { type: String, default: "" },
    attempt: { type: Number, default: 1 },
    idempotencyKey: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: true },
);
const paymentSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    provider: {
      type: String,
      enum: ["razorpay", "stripe", "paypal", "cod", "bank-transfer"],
      required: true,
    },
    providerPaymentId: { type: String, default: "" },
    providerOrderId: { type: String, default: "" },
    amount: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["created", "authorized", "captured", "failed", "refunded", "pending"],
      default: "created",
    },
    mode: { type: String, enum: ["test", "live", "demo"], default: "test" },
    method: { type: String, default: "" },
    raw: { type: Schema.Types.Mixed, default: {} },
    refunds: { type: [refundSchema], default: [] },
    failureReason: { type: String, default: "" },
  },
  { timestamps: true },
);
export const Payment = model("Payment", paymentSchema);
const paymentWebhookEventSchema = new Schema(
  {
    provider: { type: String, required: true },
    eventId: { type: String, required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: "Payment", default: null },
    status: { type: String, enum: ["processed", "ignored"], default: "processed" },
  },
  { timestamps: true },
);
paymentWebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });
export const PaymentWebhookEvent = model("PaymentWebhookEvent", paymentWebhookEventSchema);
const gatewaySchema = new Schema(
  {
    provider: {
      type: String,
      enum: ["razorpay", "stripe", "paypal", "cod", "bank-transfer"],
      required: true,
      unique: true,
    },
    enabled: { type: Boolean, default: false },
    mode: { type: String, enum: ["test", "live"], default: "test" },
    apiKey: { type: String, default: "" },
    apiSecret: { type: String, default: "" },
    webhookSecret: { type: String, default: "" },
    webhookId: { type: String, default: "" },
    displayName: { type: String, default: "" },
    instructions: { type: String, default: "" },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);
export const PaymentGateway = model("PaymentGateway", gatewaySchema);
const shippingMethodSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    price: { type: Number, default: 0 },
    freeAbove: { type: Number, default: 0 },
    estimatedDays: { type: String, default: "3-5 days" },
    locations: { type: [String], default: [] },
    pincodes: { type: [String], default: [] },
    provider: { type: String, default: "self" },
    trackingUrlTemplate: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);
export const ShippingMethod = model("ShippingMethod", shippingMethodSchema);
const shipmentEventSchema = new Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: true },
);
const shipmentSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    shippingMethodId: { type: Schema.Types.ObjectId, ref: "ShippingMethod", default: null },
    courierName: { type: String, default: "" },
    trackingNumber: { type: String, default: "" },
    trackingUrl: { type: String, default: "" },
    status: {
      type: String,
      enum: ["ready", "shipped", "in-transit", "out-for-delivery", "delivered", "failed"],
      default: "ready",
    },
    events: { type: [shipmentEventSchema], default: [] },
    notified: { type: Boolean, default: false },
  },
  { timestamps: true },
);
export const Shipment = model("Shipment", shipmentSchema);
const returnRequestSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    orderItemId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    reason: { type: String, required: true },
    description: { type: String, default: "" },
    images: { type: [String], default: [] },
    type: { type: String, enum: ["return", "exchange"], default: "return" },
    status: {
      type: String,
      enum: [
        "requested",
        "approved",
        "rejected",
        "received",
        "inspected",
        "refund-pending",
        "refunded",
        "replaced",
      ],
      default: "requested",
      index: true,
    },
    refundAmount: { type: Number, default: 0 },
    refundAttempts: { type: Number, default: 0 },
    restocked: { type: Boolean, default: false },
    history: { type: [orderTimelineSchema], default: [] },
    reviewedBy: { type: String, default: "" },
  },
  { timestamps: true },
);
export const ReturnRequest = model("ReturnRequest", returnRequestSchema);
const reviewSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", default: null, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, default: "", trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: "", trim: true, maxlength: 120 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    images: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    isVerifiedPurchase: { type: Boolean, default: false },
  },
  { timestamps: true },
);
export const Review = model("Review", reviewSchema);
