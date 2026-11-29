import { hashPassword } from "./password.js";
import { logger } from "./logger.js";
import { slugify } from "./utils.js";
import { Brand, Category, Product } from "../models/catalog.js";
import { Role, User } from "../models/identity.js";
import { Banner, Page } from "../models/content.js";
import { EmailTemplate, Setting, TaxRate } from "../models/system.js";
import { PaymentGateway } from "../models/commerce.js";
import { DEFAULT_SETTINGS } from "../routes/content.routes.js";
import { SYSTEM_ROLES } from "./permissions.js";
const CATEGORY_TREE = {
  Men: ["T-Shirts", "Shirts", "Jeans", "Trousers", "Jackets"],
  Women: ["Dresses", "Kurtis", "Tops", "Sarees", "Jeans"],
  Kids: ["Boys", "Girls", "Baby Clothing"],
  Accessories: ["Bags", "Belts", "Caps", "Other Accessories"],
};
const PRODUCTS = [
  {
    name: "MCS Mens Greg Shirt Light Blue Stripe",
    sku: "MCS-SH-001",
    price: 1299,
    discounted: 999,
    category: "Shirts",
    brand: "MCS",
    images: [],
  },
  {
    name: "Ladies Cotton Kurti",
    sku: "LK-KT-002",
    price: 899,
    discounted: 649,
    category: "Kurtis",
    brand: "Ram Swaroop",
    images: [],
  },
  {
    name: "Classic Oxford Shirt",
    sku: "OX-SH-003",
    price: 1499,
    discounted: 1099,
    category: "Shirts",
    brand: "Loom & Line",
    images: [],
  },
  {
    name: "Everyday Cotton T-Shirt",
    sku: "ED-TS-004",
    price: 699,
    discounted: 499,
    category: "T-Shirts",
    brand: "Loom & Line",
    images: [],
  },
  {
    name: "Slim Fit Denim Jeans",
    sku: "SF-JN-005",
    price: 1899,
    discounted: 1399,
    category: "Jeans",
    brand: "Denim Co",
    images: [],
  },
  {
    name: "Summer Floral Dress",
    sku: "FL-DR-006",
    price: 1699,
    discounted: 1199,
    category: "Dresses",
    brand: "Modella",
    images: [],
  },
  {
    name: "Party Wear Kurti",
    sku: "PW-KT-007",
    price: 2199,
    discounted: 1599,
    category: "Kurtis",
    brand: "Monarch",
    images: [],
  },
  {
    name: "Kids Cotton T-Shirt",
    sku: "KD-TS-008",
    price: 499,
    discounted: 349,
    category: "Boys",
    brand: "Modella",
    images: [],
  },
];
export async function seedDemoData(adminEmail, adminPassword) {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await Setting.updateOne(
      { key },
      { $setOnInsert: { key, value, group: key } },
      { upsert: true },
    );
  }
  for (const [name, permissions] of Object.entries(SYSTEM_ROLES)) {
    await Role.updateOne(
      { slug: name },
      {
        $setOnInsert: {
          name: name[0]?.toUpperCase() + name.slice(1),
          slug: name,
          permissions,
          isSystem: true,
          isActive: true,
        },
      },
      { upsert: true },
    );
  }
  if (adminEmail && adminPassword) {
    const existing = await User.findOne({ email: adminEmail });
    if (!existing) {
      await User.create({
        name: "Store Admin",
        email: adminEmail,
        passwordHash: await hashPassword(adminPassword),
        role: "superadmin",
        isVerified: true,
        isActive: true,
      });
    }
  } else if (adminEmail) {
    logger.warn(
      "SEED_ADMIN_PASSWORD is required to create the administrator; skipping admin creation",
    );
  }
  await TaxRate.updateOne(
    { name: "GST 5%" },
    {
      $setOnInsert: {
        name: "GST 5%",
        rate: 5,
        gstType: "CGST_SGST",
        inclusive: false,
        isActive: true,
      },
    },
    { upsert: true },
  );
  await TaxRate.updateOne(
    { name: "GST 12%" },
    {
      $setOnInsert: {
        name: "GST 12%",
        rate: 12,
        gstType: "CGST_SGST",
        inclusive: false,
        isActive: true,
      },
    },
    { upsert: true },
  );
  for (const provider of ["razorpay", "stripe", "paypal", "cod", "bank-transfer"]) {
    await PaymentGateway.updateOne(
      { provider },
      {
        $setOnInsert: {
          provider,
          enabled: provider === "cod",
          mode: "test",
          displayName: provider.replace("-", " "),
        },
      },
      { upsert: true },
    );
  }
  const categoryIds = new Map();
  for (const [parentName, children] of Object.entries(CATEGORY_TREE)) {
    const parent = await Category.findOneAndUpdate(
      { slug: slugify(parentName) },
      {
        $setOnInsert: {
          name: parentName,
          slug: slugify(parentName),
          isActive: true,
          displayOrder: Object.keys(CATEGORY_TREE).indexOf(parentName),
        },
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    );
    categoryIds.set(parentName, String(parent._id));
    for (const childName of children) {
      const child = await Category.findOneAndUpdate(
        { slug: slugify(childName) },
        {
          $setOnInsert: {
            name: childName,
            slug: slugify(childName),
            parentId: parent._id,
            isActive: true,
          },
        },
        { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
      );
      categoryIds.set(childName, String(child._id));
    }
  }
  const brandIds = new Map();
  for (const brandName of ["MCS", "Loom & Line", "Ram Swaroop", "Denim Co", "Modella", "Monarch"]) {
    const brand = await Brand.findOneAndUpdate(
      { slug: slugify(brandName) },
      { $setOnInsert: { name: brandName, slug: slugify(brandName), isActive: true } },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    );
    brandIds.set(brandName, String(brand._id));
  }
  for (const [index, item] of PRODUCTS.entries()) {
    const slug = slugify(item.name);
    const categoryId = categoryIds.get(item.category);
    const parentName = Object.entries(CATEGORY_TREE).find(([, children]) =>
      children.includes(item.category),
    )?.[0];
    const subcategoryId = parentName ? categoryIds.get(parentName) : undefined;
    const variants = ["S", "M", "L", "XL"].flatMap((size) =>
      ["Black", "White"].map((color) => ({
        size,
        color,
        sku: `${item.sku}-${size}-${color[0]}`,
        stock: 10 + ((size.charCodeAt(0) + color.length + index) % 15),
        price: item.discounted,
        images: [],
        isEnabled: true,
      })),
    );
    await Product.updateOne(
      { slug },
      {
        $setOnInsert: {
          name: item.name,
          slug,
          sku: item.sku,
          categoryId,
          subcategoryId,
          brandId: brandIds.get(item.brand),
          shortDescription: `${item.name} — premium quality clothing.`,
          description: `<p>${item.name} is crafted from breathable fabric for all-day comfort. A versatile addition to your wardrobe.</p>`,
          regularPrice: item.price,
          discountedPrice: item.discounted,
          images: [],
          tags: ["featured", "new", "clothing"],
          isFeatured: index < 4,
          isNewArrival: index % 2 === 0,
          isBestSeller: index % 3 === 0,
          isActive: true,
          status: "published",
          hasVariants: true,
          variants,
          stock: variants.reduce((sum, variant) => sum + variant.stock, 0),
          hsnCode: "6109",
          lowStockThreshold: 5,
        },
      },
      { upsert: true },
    );
  }
  const banners = [
    {
      title: "The Everyday Edit",
      description: "Natural fabrics. Thoughtful cuts. Made to last.",
      buttonText: "Shop collection",
      buttonLink: "/shop",
      displayOrder: 1,
    },
    {
      title: "New Season Arrivals",
      description: "Fresh layers for the days ahead.",
      buttonText: "Explore new in",
      buttonLink: "/shop?sort=latest",
      displayOrder: 2,
    },
  ];
  for (const banner of banners) {
    await Banner.updateOne({ title: banner.title }, { $setOnInsert: banner }, { upsert: true });
  }
  const pages = {
    "about-us": {
      title: "About Us",
      type: "about",
      content: "<h2>Our story</h2><p>Loom & Line makes considered clothing for everyday life.</p>",
    },
    "contact-us": {
      title: "Contact Us",
      type: "contact",
      content: "<h2>Get in touch</h2><p>Email hello@loomandline.local or call +91 98765 43210.</p>",
    },
    "privacy-policy": {
      title: "Privacy Policy",
      type: "privacy",
      content: "<p>We respect your privacy and protect your data.</p>",
    },
    "terms-and-conditions": {
      title: "Terms & Conditions",
      type: "terms",
      content: "<p>By using this store you agree to our terms.</p>",
    },
    "shipping-policy": {
      title: "Shipping Policy",
      type: "shipping",
      content: "<p>We ship across India within 3-7 working days.</p>",
    },
    "return-refund-policy": {
      title: "Return & Refund Policy",
      type: "returns",
      content: "<p>Returns are accepted within 7 days of delivery.</p>",
    },
    faq: {
      title: "FAQ",
      type: "faq",
      content:
        "<h2>Frequently asked questions</h2><p>How do I track my order? Use the tracking link in your shipping email.</p>",
    },
    "size-guide": {
      title: "Size Guide",
      type: "size-guide",
      content: "<p>Measure around the fullest part of your chest for the best fit.</p>",
    },
  };
  for (const [slug, page] of Object.entries(pages)) {
    await Page.updateOne(
      { slug },
      { $setOnInsert: { ...page, slug, isActive: true } },
      { upsert: true },
    );
  }
}
export const DEFAULT_EMAIL_TEMPLATES = DEFAULT_SETTINGS;
export async function seedEmailTemplates() {
  const templates = {
    registration: {
      subject: "Welcome to {{siteName}}",
      body: "Hi {{name}}, your verification code is {{otp}}.",
    },
    verification: { subject: "Verify your email", body: "Your code is {{otp}}." },
    password_reset: { subject: "Reset password", body: "Your code is {{otp}}." },
    order_confirmation: {
      subject: "Order {{orderNumber}} confirmed",
      body: "Thanks {{name}}! Your order total is {{total}}.",
    },
    payment_confirmation: {
      subject: "Payment received",
      body: "We received {{total}} for {{orderNumber}}.",
    },
    order_status: {
      subject: "Order {{orderNumber}} update",
      body: "Your order is now {{status}}.",
    },
    shipping: {
      subject: "Order shipped",
      body: "{{courier}} tracking {{trackingNumber}} {{trackingUrl}}",
    },
    delivery: { subject: "Order delivered", body: "Your order {{orderNumber}} was delivered." },
    cancellation: { subject: "Order cancelled", body: "Order {{orderNumber}} was cancelled." },
    refund: {
      subject: "Refund update",
      body: "Refund of {{total}} for {{orderNumber}}: {{status}}.",
    },
    new_order_admin: {
      subject: "New order {{orderNumber}}",
      body: "{{name}} placed an order worth {{total}}.",
    },
  };
  for (const [key, template] of Object.entries(templates)) {
    await EmailTemplate.updateOne(
      { key },
      { $setOnInsert: { key, ...template, description: key } },
      { upsert: true },
    );
  }
}
