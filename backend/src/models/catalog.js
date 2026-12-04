import { Schema, model } from "mongoose";
const seoSchema = new Schema(
  {
    title: { type: String, default: "" },
    description: { type: String, default: "" },
  },
  { _id: false },
);
const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    banner: { type: String, default: "" },
    parentId: { type: Schema.Types.ObjectId, ref: "Category", default: null, index: true },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
    seo: { type: seoSchema, default: () => ({}) },
  },
  { timestamps: true },
);
export const Category = model("Category", categorySchema);
const brandSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    logo: { type: String, default: "" },
    description: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
    seo: { type: seoSchema, default: () => ({}) },
  },
  { timestamps: true },
);
export const Brand = model("Brand", brandSchema);
const variantSchema = new Schema(
  {
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    sku: { type: String, required: true, trim: true, index: true },
    stock: { type: Number, default: 0, min: 0 },
    price: { type: Number, default: 0 },
    images: { type: [String], default: [] },
    isEnabled: { type: Boolean, default: true },
  },
  { _id: true },
);
const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    sku: { type: String, required: true, trim: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null, index: true },
    subcategoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null, index: true },
    brandId: { type: Schema.Types.ObjectId, ref: "Brand", default: null, index: true },
    shortDescription: { type: String, default: "" },
    description: { type: String, default: "" },
    regularPrice: { type: Number, required: true, min: 0 },
    discountedPrice: { type: Number, default: 0 },
    images: { type: [String], default: [] },
    video: { type: String, default: "" },
    tags: { type: [String], default: [] },
    seo: { type: seoSchema, default: () => ({}) },
    isFeatured: { type: Boolean, default: false, index: true },
    isNewArrival: { type: Boolean, default: false, index: true },
    isBestSeller: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ["draft", "published"], default: "published" },
    hasVariants: { type: Boolean, default: false },
    variants: { type: [variantSchema], default: [] },
    sizeChartId: { type: Schema.Types.ObjectId, ref: "SizeChart", default: null },
    taxClassId: { type: Schema.Types.ObjectId, ref: "TaxRate", default: null },
    hsnCode: { type: String, default: "" },
    stock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    ratingAverage: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
    viewCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);
productSchema.index({ name: "text", sku: "text", tags: "text", description: "text" });
productSchema.index({ stock: 1 });
productSchema.index({ isActive: 1, stock: 1 });
export const Product = model("Product", productSchema);
const measurementSchema = new Schema(
  {
    size: { type: String, required: true },
    values: { type: Map, of: String, default: () => new Map() },
  },
  { _id: true },
);
const sizeChartSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    unit: { type: String, enum: ["CM", "Inches"], default: "CM" },
    measurements: { type: [measurementSchema], default: [] },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    productId: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const SizeChart = model("SizeChart", sizeChartSchema);
const stockMovementSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    variantSku: { type: String, default: "" },
    type: {
      type: String,
      enum: ["stock-in", "stock-out", "adjustment", "order", "cancel", "return", "refund"],
      required: true,
    },
    quantity: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    reason: { type: String, default: "" },
    reference: { type: String, default: "" },
    performedBy: { type: String, default: "system" },
  },
  { timestamps: true },
);
export const StockMovement = model("StockMovement", stockMovementSchema);
