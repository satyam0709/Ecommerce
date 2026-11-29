import { Schema, model } from "mongoose";
const bannerSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    buttonText: { type: String, default: "Shop now" },
    buttonLink: { type: String, default: "/shop" },
    desktopImage: { type: String, default: "" },
    mobileImage: { type: String, default: "" },
    alignment: { type: String, enum: ["left", "center", "right"], default: "left" },
    startAt: { type: Date, default: null },
    endAt: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);
export const Banner = model("Banner", bannerSchema);
const pageSchema = new Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    content: { type: String, default: "" },
    type: {
      type: String,
      enum: [
        "about",
        "contact",
        "privacy",
        "terms",
        "shipping",
        "returns",
        "faq",
        "size-guide",
        "custom",
      ],
      default: "custom",
    },
    seo: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const Page = model("Page", pageSchema);
const subscriberSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    status: { type: String, enum: ["subscribed", "unsubscribed"], default: "subscribed" },
    source: { type: String, default: "newsletter" },
  },
  { timestamps: true },
);
export const NewsletterSubscriber = model("NewsletterSubscriber", subscriberSchema);
const contactMessageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: "", trim: true },
    subject: { type: String, default: "", trim: true },
    message: { type: String, required: true, trim: true },
    status: { type: String, enum: ["new", "read", "replied", "archived"], default: "new" },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);
export const ContactMessage = model("ContactMessage", contactMessageSchema);
