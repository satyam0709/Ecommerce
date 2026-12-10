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
  // MEN'S COLLECTION
  {
    name: "Indigo Oxford Button-Down Shirt",
    sku: "MN-SH-001",
    price: 1699,
    discounted: 1299,
    category: "Shirts",
    brand: "Loom & Line",
    images: ["/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp"],
    shortDescription: "Tailored indigo oxford shirt crafted from breathable 100% cotton.",
    description:
      "<p>Our Indigo Oxford Button-Down Shirt combines classic tailoring with all-day comfort. Woven from heavyweight combed cotton with a soft garment wash, it pairs effortlessly with chinos or denim.</p>",
  },
  {
    name: "Army Double-Cloth Short Sleeve Shirt",
    sku: "MN-SH-002",
    price: 1599,
    discounted: 1199,
    category: "Shirts",
    brand: "MCS",
    images: [
      "/images/products/men/corridor-nyc-designer-Army-Double-Cloth-Short-Sleeve-Shirt.webp",
    ],
    shortDescription:
      "Textured army-green double-cloth short sleeve shirt for warm-weather layering.",
    description:
      "<p>Designed with a relaxed camp-inspired silhouette, this double-cloth short sleeve shirt offers rich texture and breathable comfort for casual weekends.</p>",
  },
  {
    name: "Classic White Crewneck T-Shirt",
    sku: "MN-TS-003",
    price: 799,
    discounted: 549,
    category: "T-Shirts",
    brand: "Loom & Line",
    images: [
      "/images/products/men/simple-white-t-shirt-on-soft-blue-background-ai-generative-free-photo.jpg",
    ],
    shortDescription: "Essential heavyweight organic cotton crewneck tee in crisp white.",
    description:
      "<p>A wardrobe staple cut from 220 GSM organic cotton jersey. Pre-shrunk with a reinforced ribbed collar that holds its shape wash after wash.</p>",
  },
  {
    name: "Minimalist Everyday Men's Tee",
    sku: "MN-TS-004",
    price: 749,
    discounted: 499,
    category: "T-Shirts",
    brand: "Loom & Line",
    images: ["/images/products/men/tshirt.webp"],
    shortDescription: "Soft-touch everyday cotton t-shirt with a clean modern fit.",
    description:
      "<p>Crafted for effortless daily wear, this breathable cotton tee features a tailored shoulder seam and smooth finish.</p>",
  },
  {
    name: "Essential Pullover Hoodie",
    sku: "MN-JK-005",
    price: 1999,
    discounted: 1499,
    category: "Jackets",
    brand: "Modella",
    images: ["/images/products/men/white-hoodie-mockup-on-a-hanger-photo.jpg"],
    shortDescription: "Cozy brushed-fleece white hoodie with structured hood and kangaroo pocket.",
    description:
      "<p>Made from ultra-soft cotton-blend fleece, this minimalist white hoodie delivers warmth without bulk. Ideal for layering across seasons.</p>",
  },
  {
    name: "Structured Men's Utility Jacket",
    sku: "MN-JK-006",
    price: 2899,
    discounted: 2199,
    category: "Jackets",
    brand: "MCS",
    images: ["/images/products/men/jacket.webp"],
    shortDescription: "Weather-ready structured utility jacket with clean front placket.",
    description:
      "<p>Built for transitional weather, this men's utility jacket features durable woven cotton twill, reinforced stitching, and deep functional pockets.</p>",
  },
  {
    name: "Slim Fit Men's Denim Jeans",
    sku: "MN-JN-007",
    price: 1899,
    discounted: 1399,
    category: "Jeans",
    brand: "Denim Co",
    images: ["/images/products/men/jeans.webp"],
    shortDescription: "Classic slim-fit stretch denim jeans with subtle vintage wash.",
    description:
      "<p>Cut with a modern tapered leg and a hint of elastane for unrestricted movement. Finished with sturdy brass hardware.</p>",
  },
  {
    name: "Tailored Men's Chino Trousers",
    sku: "MN-TR-008",
    price: 1799,
    discounted: 1299,
    category: "Trousers",
    brand: "MCS",
    images: ["/images/products/men/pant.webp"],
    shortDescription: "Versatile slim-tapered chino trousers in breathable stretch twill.",
    description:
      "<p>From office hours to evening plans, these tailored chinos offer a sharp silhouette and comfortable stretch cotton-twill construction.</p>",
  },
  {
    name: "Heritage Casual Men's Shirt",
    sku: "MN-SH-009",
    price: 1399,
    discounted: 999,
    category: "Shirts",
    brand: "Loom & Line",
    images: ["/images/products/men/2-8.jpg"],
    shortDescription: "Relaxed-fit casual button-up shirt in soft washed cotton.",
    description:
      "<p>Effortlessly styled for everyday wear, this heritage casual shirt features a neat collar and breathable weave.</p>",
  },
  {
    name: "Urban Streetwear Men's Top",
    sku: "MN-TS-010",
    price: 999,
    discounted: 749,
    category: "T-Shirts",
    brand: "Monarch",
    images: ["/images/products/men/51rkKPruYvL.jpg"],
    shortDescription: "Contemporary men's casual top with a relaxed everyday drape.",
    description:
      "<p>Designed for modern street style, this piece pairs a comfortable cut with durable, easy-care cotton fabric.</p>",
  },
  {
    name: "Smart Casual Men's Polo & Tee",
    sku: "MN-TS-011",
    price: 1199,
    discounted: 899,
    category: "T-Shirts",
    brand: "MCS",
    images: ["/images/products/men/download.webp"],
    shortDescription: "Refined smart-casual men's top suitable for work or weekend.",
    description:
      "<p>A versatile addition to any rotation, offering a clean neckline and breathable knit construction.</p>",
  },
  {
    name: "Classic Men's Everyday Shirt",
    sku: "MN-SH-012",
    price: 1499,
    discounted: 1099,
    category: "Shirts",
    brand: "Loom & Line",
    images: ["/images/products/men/download-1.webp"],
    shortDescription: "Crisp everyday men's shirt with tailored cuffs and hem.",
    description:
      "<p>Woven for breathability and structure, this classic shirt transitions seamlessly from desk to dinner.</p>",
  },
  {
    name: "Relaxed Fit Men's Loungewear",
    sku: "MN-TS-013",
    price: 1099,
    discounted: 799,
    category: "T-Shirts",
    brand: "Modella",
    images: ["/images/products/men/download-2.webp"],
    shortDescription: "Ultra-comfortable relaxed-fit men's top for off-duty days.",
    description:
      "<p>Soft-washed jersey meets a roomy silhouette for maximum comfort at home or on the move.</p>",
  },
  {
    name: "Tailored Men's Formal Shirt",
    sku: "MN-SH-014",
    price: 1699,
    discounted: 1249,
    category: "Shirts",
    brand: "Monarch",
    images: ["/images/products/men/istockphoto-934211686-612x612.jpg"],
    shortDescription: "Sharp tailored men's shirt with a smooth, wrinkle-resistant finish.",
    description:
      "<p>Crafted for polished occasions, featuring a structured collar and clean button placket.</p>",
  },
  {
    name: "Modern Men's Casual Layer",
    sku: "MN-JK-015",
    price: 2199,
    discounted: 1699,
    category: "Jackets",
    brand: "Denim Co",
    images: ["/images/products/men/OIP.webp"],
    shortDescription: "Lightweight men's casual outer layer for year-round styling.",
    description:
      "<p>Easy to throw over any tee or shirt, this modern layer adds instant structure to casual outfits.</p>",
  },
  {
    name: "Signature Men's Knit Top",
    sku: "MN-TS-016",
    price: 1299,
    discounted: 949,
    category: "T-Shirts",
    brand: "Loom & Line",
    images: ["/images/products/men/th.webp"],
    shortDescription: "Fine-knit men's top with a soft handfeel and clean silhouette.",
    description:
      "<p>Breathable knitwear designed for effortless layering under jackets or wearing solo.</p>",
  },

  // WOMEN'S COLLECTION
  {
    name: "Editorial Draped Women's Dress",
    sku: "WM-DR-017",
    price: 2299,
    discounted: 1799,
    category: "Dresses",
    brand: "Modella",
    images: ["/images/products/women/pexels-arina-dmitrieva-66352626-14440412.jpg"],
    shortDescription: "Flowing editorial women's dress with an effortless, flattering drape.",
    description:
      "<p>Designed to move gracefully, this women's dress features a refined silhouette crafted from lightweight, breathable fabric.</p>",
  },
  {
    name: "Minimalist Women's Poplin Shirt",
    sku: "WM-TP-018",
    price: 1499,
    discounted: 1099,
    category: "Tops",
    brand: "Loom & Line",
    images: ["/images/products/women/pexels-izafi-18600910.jpg"],
    shortDescription: "Crisp modern women's top with clean lines and relaxed tailoring.",
    description:
      "<p>A versatile wardrobe foundation that pairs effortlessly with high-waisted trousers, denim, or skirts.</p>",
  },
  {
    name: "Artisanal Women's Kurti",
    sku: "WM-KT-019",
    price: 1599,
    discounted: 1199,
    category: "Kurtis",
    brand: "Ram Swaroop",
    images: ["/images/products/women/pexels-maghfira-deandra-44055986-7417471.jpg"],
    shortDescription: "Graceful women's kurti crafted from soft, breathable cotton.",
    description:
      "<p>Blending traditional elegance with modern comfort, this kurti is ideal for both everyday wear and festive gatherings.</p>",
  },
  {
    name: "Contemporary Women's Midi Dress",
    sku: "WM-DR-020",
    price: 2499,
    discounted: 1899,
    category: "Dresses",
    brand: "Monarch",
    images: ["/images/products/women/pexels-mart-production-9558711.jpg"],
    shortDescription: "Chic contemporary midi dress with a tailored waist and fluid hem.",
    description:
      "<p>Elevated yet effortless, this midi dress transitions smoothly from daytime meetings to evening dinners.</p>",
  },
  {
    name: "Tailored Women's Studio Top",
    sku: "WM-TP-021",
    price: 1399,
    discounted: 999,
    category: "Tops",
    brand: "Modella",
    images: ["/images/products/women/pexels-nguyendesigner-17293344.jpg"],
    shortDescription: "Refined women's studio top with a soft drape and modern neckline.",
    description:
      "<p>Crafted from smooth, breathable fabric for a polished look that stays comfortable all day.</p>",
  },
  {
    name: "Women's Classic Tailored Jacket",
    sku: "WM-JK-022",
    price: 2799,
    discounted: 2149,
    category: "Tops",
    brand: "Monarch",
    images: ["/images/products/women/jacket.webp"],
    shortDescription: "Structured women's jacket designed for effortless layering.",
    description:
      "<p>A timeless outerwear piece with clean lapels and a tailored fit that sharpens any outfit.</p>",
  },
  {
    name: "Women's High-Rise Denim Jeans",
    sku: "WM-JN-023",
    price: 1999,
    discounted: 1499,
    category: "Jeans",
    brand: "Denim Co",
    images: ["/images/products/women/jeans.webp"],
    shortDescription: "Flattering high-rise women's jeans in comfortable stretch denim.",
    description:
      "<p>Designed to hold their shape while offering all-day flexibility, these high-rise jeans are an everyday essential.</p>",
  },
  {
    name: "Women's Crisp Button-Up Shirt",
    sku: "WM-TP-024",
    price: 1499,
    discounted: 1149,
    category: "Tops",
    brand: "Loom & Line",
    images: ["/images/products/women/shirt.webp"],
    shortDescription: "Classic women's button-up shirt in breathable woven cotton.",
    description:
      "<p>Crisp, versatile, and endlessly wearable—tuck it into tailored trousers or wear it relaxed over denim.</p>",
  },
  {
    name: "Women's Relaxed Linen-Blend Shirt",
    sku: "WM-TP-025",
    price: 1599,
    discounted: 1199,
    category: "Tops",
    brand: "Loom & Line",
    images: ["/images/products/women/shirt-2.webp"],
    shortDescription: "Breezy relaxed-fit women's shirt for warm-weather sophistication.",
    description:
      "<p>Lightweight and airy, this relaxed shirt brings effortless polish to your everyday wardrobe.</p>",
  },
  {
    name: "Women's Signature Evening Top",
    sku: "WM-TP-026",
    price: 1699,
    discounted: 1249,
    category: "Tops",
    brand: "Modella",
    images: ["/images/products/women/top-2.webp"],
    shortDescription: "Elegant women's top with a refined silhouette for day-to-night wear.",
    description:
      "<p>Thoughtfully cut for a flattering fit, this signature top pairs beautifully with statement accessories.</p>",
  },

  // GIRLS' COLLECTION (Kids -> Girls)
  {
    name: "Girls' Floral Party Frock",
    sku: "GR-FR-027",
    price: 1199,
    discounted: 899,
    category: "Girls",
    brand: "Modella",
    images: ["/images/products/girl/frock.webp"],
    shortDescription: "Charming girls' frock with a comfortable cotton lining and flared skirt.",
    description:
      "<p>Made for twirling and celebrations, this girls' frock combines soft, skin-friendly cotton with a playful silhouette.</p>",
  },
  {
    name: "Girls' Everyday Half-Sleeve T-Shirt",
    sku: "GR-HT-028",
    price: 599,
    discounted: 429,
    category: "Girls",
    brand: "Loom & Line",
    images: ["/images/products/girl/half-tshirt.webp"],
    shortDescription: "Soft cotton half-sleeve t-shirt for girls, built for active play.",
    description:
      "<p>Breathable, gentle on skin, and easy to wash—this everyday half-sleeve tee keeps up with every adventure.</p>",
  },
  {
    name: "Girls' Cozy Hooded Jacket",
    sku: "GR-JK-029",
    price: 1499,
    discounted: 1099,
    category: "Girls",
    brand: "Modella",
    images: ["/images/products/girl/jacket.webp"],
    shortDescription: "Warm and lightweight girls' jacket for breezy days.",
    description:
      "<p>Designed with a soft inner lining and smooth zipper closure to keep her cozy and comfortable outdoors.</p>",
  },
  {
    name: "Girls' Quilted Winter Jacket",
    sku: "GR-JK-030",
    price: 1699,
    discounted: 1249,
    category: "Girls",
    brand: "Monarch",
    images: ["/images/products/girl/jacket-2.webp"],
    shortDescription: "Stylish quilted girls' jacket offering warmth without heavy bulk.",
    description:
      "<p>Padded for extra warmth with a neat, comfortable fit that layers easily over sweaters and tees.</p>",
  },
  {
    name: "Girls' Stretch Denim Jeans",
    sku: "GR-JN-031",
    price: 1099,
    discounted: 799,
    category: "Girls",
    brand: "Denim Co",
    images: ["/images/products/girl/jeans.webp"],
    shortDescription: "Durable stretch-denim jeans for girls with an adjustable waistband.",
    description: "<p>Crafted from soft, flexible denim so she can move freely all day long.</p>",
  },
  {
    name: "Girls' Classic Cotton T-Shirt",
    sku: "GR-TS-032",
    price: 549,
    discounted: 399,
    category: "Girls",
    brand: "Loom & Line",
    images: ["/images/products/girl/tshirt.webp"],
    shortDescription: "Breathable 100% cotton girls' t-shirt in a comfortable regular fit.",
    description:
      "<p>An essential everyday tee for girls, made from combed cotton for lasting softness.</p>",
  },

  // BOYS' / KIDS' COLLECTION (Kids -> Boys)
  {
    name: "Boys' All-Weather Bomber Jacket",
    sku: "KD-JK-033",
    price: 1499,
    discounted: 1099,
    category: "Boys",
    brand: "MCS",
    images: ["/images/products/kid/jacket.webp"],
    shortDescription: "Durable boys' bomber jacket with ribbed cuffs and warm lining.",
    description:
      "<p>Built for school days and weekend outings, this boys' jacket offers wind resistance and easy-zip comfort.</p>",
  },
  {
    name: "Boys' Puffer Layering Jacket",
    sku: "KD-JK-034",
    price: 1699,
    discounted: 1249,
    category: "Boys",
    brand: "Monarch",
    images: ["/images/products/kid/jacket-2.webp"],
    shortDescription: "Insulated boys' puffer jacket for crisp mornings and chilly evenings.",
    description:
      "<p>Lightweight insulation keeps him warm without restricting movement during play.</p>",
  },
  {
    name: "Boys' Rugged Denim Jeans",
    sku: "KD-JN-035",
    price: 1099,
    discounted: 799,
    category: "Boys",
    brand: "Denim Co",
    images: ["/images/products/kid/jeans.avif"],
    shortDescription: "Sturdy boys' denim jeans with reinforced knees and stretch comfort.",
    description:
      "<p>Made to handle active days, these boys' jeans pair classic five-pocket styling with soft stretch denim.</p>",
  },
  {
    name: "Boys' Smart Casual Shirt",
    sku: "KD-SH-036",
    price: 999,
    discounted: 749,
    category: "Boys",
    brand: "Loom & Line",
    images: ["/images/products/kid/shirt.webp"],
    shortDescription: "Crisp cotton button-down shirt for boys, ideal for family occasions.",
    description:
      "<p>Soft-washed cotton keeps him comfortable while looking sharp for parties, school events, and outings.</p>",
  },
  {
    name: "Boys' Everyday Crewneck T-Shirt",
    sku: "KD-TS-037",
    price: 499,
    discounted: 349,
    category: "Boys",
    brand: "Loom & Line",
    images: ["/images/products/kid/tshirt.webp"],
    shortDescription: "Soft, breathable cotton t-shirt for boys in a classic crewneck cut.",
    description:
      "<p>Lightweight jersey knit that stays soft and comfortable from morning to bedtime.</p>",
  },
  {
    name: "Boys' Weekend Casual Outfit Set",
    sku: "KD-ST-038",
    price: 1299,
    discounted: 949,
    category: "Boys",
    brand: "Modella",
    images: ["/images/products/kid/shirt.webp", "/images/products/kid/jacket.webp"],
    shortDescription: "Coordinated boys' casual outfit crafted from soft cotton-blend fabric.",
    description:
      "<p>Easy to wear and built for play, this boys' weekend set delivers effortless style and all-day comfort.</p>",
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
        $set: {
          images: item.images ?? [],
          shortDescription: item.shortDescription ?? `${item.name} — premium quality clothing.`,
          description:
            item.description ??
            `<p>${item.name} is crafted from breathable fabric for all-day comfort. A versatile addition to your wardrobe.</p>`,
          isFeatured: index % 4 === 0,
          isNewArrival: index % 2 === 0,
          isBestSeller: index % 3 === 0,
        },
        $setOnInsert: {
          name: item.name,
          slug,
          sku: item.sku,
          categoryId,
          subcategoryId,
          brandId: brandIds.get(item.brand),
          regularPrice: item.price,
          discountedPrice: item.discounted,
          tags: ["featured", "new", "clothing"],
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

/**
 * Idempotently seeds system roles (by unique slug) and one credential each for
 * Super Admin, Staff, Customer, and optional read-only Viewer.
 * - Preserves existing roles and permissions ($setOnInsert).
 * - Never overwrites existing user passwords; only ensures role & roleRef assignment.
 */
export async function seedRoleAccounts({ admin, staff, user, viewer } = {}) {
  const roleEntries = [...Object.entries(SYSTEM_ROLES), ["customer", []]];
  const roleMap = new Map();
  for (const [key, permissions] of roleEntries) {
    const slug = slugify(key);
    const displayName = slug.charAt(0).toUpperCase() + slug.slice(1);
    let roleDoc = await Role.findOne({ slug });
    if (!roleDoc) {
      roleDoc = await Role.findOneAndUpdate(
        { slug },
        {
          $setOnInsert: {
            name: displayName,
            slug,
            permissions,
            isSystem: true,
            isActive: true,
          },
        },
        { upsert: true, returnDocument: "after" },
      );
    } else if (key === "viewer") {
      roleDoc = await Role.findOneAndUpdate(
        { slug },
        { $set: { name: displayName, permissions, isSystem: true, isActive: true } },
        { returnDocument: "after" },
      );
    }
    roleMap.set(slug, roleDoc);
  }

  const specs = [
    { label: "Admin", spec: admin, role: "superadmin", defaultName: "Store Admin" },
    { label: "Staff", spec: staff, role: "staff", defaultName: "Store Staff" },
    { label: "Customer", spec: user, role: "customer", defaultName: "Store Customer" },
    { label: "Read-only viewer", spec: viewer, role: "viewer", defaultName: "Store Demo Viewer" },
  ];

  const results = [];
  for (const { label, spec, role, defaultName } of specs) {
    const email = spec?.email?.trim().toLowerCase();
    const password = spec?.password;
    if (!email || !password) {
      results.push({ label, role, status: "skipped" });
      continue;
    }

    const roleDoc = roleMap.get(role) ?? null;
    const existing = await User.findOne({ email });

    if (existing) {
      if (role === "viewer" && existing.role !== "viewer") {
        throw new Error(
          `Cannot seed the read-only viewer: ${email} already belongs to a ${existing.role} account.`,
        );
      }
      const updates = {};
      if (existing.role !== role) {
        updates.role = role;
      }
      if (roleDoc && String(existing.roleRef ?? "") !== String(roleDoc._id)) {
        updates.roleRef = roleDoc._id;
      }
      if (!existing.isVerified) {
        updates.isVerified = true;
      }
      if (!existing.isActive) {
        updates.isActive = true;
      }
      if (role === "viewer" && Array.isArray(existing.permissions) && existing.permissions.length) {
        updates.permissions = [];
      }
      if (Object.keys(updates).length > 0) {
        await User.updateOne({ _id: existing._id }, { $set: updates });
      }
      results.push({ label, role, email, status: "already exists, role verified" });
      continue;
    }

    const passwordHash = await hashPassword(password);
    await User.create({
      name: spec.name?.trim() || defaultName,
      email,
      passwordHash,
      role,
      roleRef: roleDoc?._id ?? null,
      isVerified: true,
      isActive: true,
    });
    results.push({ label, role, email, status: "created" });
  }
  return results;
}
