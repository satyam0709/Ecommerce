import { Schema, model } from "mongoose";
const addressSchema = new Schema(
  {
    label: { type: String, default: "Home" },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: "" },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, default: "India" },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
    mobile: { type: String, trim: true, default: "", index: true },
    passwordHash: { type: String, default: "" },
    role: {
      type: String,
      enum: ["customer", "staff", "admin", "superadmin"],
      default: "customer",
      index: true,
    },
    roleRef: { type: Schema.Types.ObjectId, ref: "Role", default: null },
    permissions: { type: [String], default: [] },
    isVerified: { type: Boolean, default: false },
    mobileVerified: { type: Boolean, default: false },
    verificationToken: { type: String, default: null },
    resetToken: { type: String, default: null },
    resetExpires: { type: Date, default: null },
    googleId: { type: String, default: null, index: true },
    avatar: { type: String, default: "" },
    addresses: { type: [addressSchema], default: [] },
    status: { type: String, enum: ["active", "blocked"], default: "active" },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
    refreshTokenHash: { type: String, default: null },
    totalSpent: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true } },
);
userSchema.virtual("orders", { ref: "Order", localField: "_id", foreignField: "userId" });
// Loosely typed on purpose: routes own request-specific validation via Zod.
export const User = model("User", userSchema);
const roleSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, default: "" },
    permissions: { type: [String], default: [] },
    isSystem: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const Role = model("Role", roleSchema);
const otpSchema = new Schema(
  {
    identifier: { type: String, required: true, index: true },
    channel: { type: String, enum: ["email", "mobile"], default: "email" },
    purpose: { type: String, enum: ["verify", "reset", "login"], default: "verify" },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
export const OtpToken = model("OtpToken", otpSchema);
