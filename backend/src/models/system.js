import { Schema, model } from "mongoose";
const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    value: { type: Schema.Types.Mixed, default: null },
    group: { type: String, default: "general" },
    label: { type: String, default: "" },
  },
  { timestamps: true },
);
export const Setting = model("Setting", settingSchema);
const taxRateSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    rate: { type: Number, required: true, min: 0 },
    gstType: { type: String, enum: ["CGST_SGST", "IGST", "NONE"], default: "CGST_SGST" },
    inclusive: { type: Boolean, default: false },
    hsnCodes: { type: [String], default: [] },
    categoryIds: { type: [Schema.Types.ObjectId], ref: "Category", default: [] },
    productIds: { type: [Schema.Types.ObjectId], ref: "Product", default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const TaxRate = model("TaxRate", taxRateSchema);
const notificationSchema = new Schema(
  {
    type: { type: String, required: true, index: true },
    recipient: { type: String, required: true },
    subject: { type: String, default: "" },
    body: { type: String, default: "" },
    channel: { type: String, enum: ["email", "sms", "whatsapp", "push"], default: "email" },
    status: { type: String, enum: ["queued", "sent", "failed"], default: "queued" },
    provider: { type: String, default: "log" },
    error: { type: String, default: "" },
    relatedTo: { type: String, default: "" },
  },
  { timestamps: true },
);
export const Notification = model("Notification", notificationSchema);
const emailTemplateSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    description: { type: String, default: "" },
  },
  { timestamps: true },
);
export const EmailTemplate = model("EmailTemplate", emailTemplateSchema);
const activityLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    actorName: { type: String, default: "system" },
    action: { type: String, required: true, index: true },
    module: { type: String, default: "" },
    entityId: { type: String, default: "" },
    details: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true },
);
export const ActivityLog = model("ActivityLog", activityLogSchema);
const searchLogSchema = new Schema(
  {
    query: { type: String, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resultsCount: { type: Number, default: 0 },
    filters: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);
export const SearchLog = model("SearchLog", searchLogSchema);
const redirectSchema = new Schema(
  {
    from: { type: String, required: true, unique: true },
    to: { type: String, required: true },
    code: { type: Number, default: 301 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const Redirect = model("Redirect", redirectSchema);
const installationSchema = new Schema(
  {
    singletonKey: { type: String, default: "primary", unique: true },
    locked: { type: Boolean, default: false },
    installing: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    version: { type: String, default: "1.0.0" },
    licenseKey: { type: String, default: "" },
    adminEmail: { type: String, default: "" },
  },
  { timestamps: true },
);
export const Installation = model("Installation", installationSchema);
