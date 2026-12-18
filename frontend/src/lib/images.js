import { API_BASE } from "@/lib/env";

/**
 * Maps legacy extensionless, space-containing, or broken seed image paths
 * to their normalized files under `frontend/public/images/products/`.
 * Ensures existing database records resolve cleanly without re-seeding.
 */
export const LEGACY_IMAGE_MAP = {
  "/images/products/girl/frock": "/images/products/girl/frock.webp",
  "/images/products/girl/half tshirt": "/images/products/girl/half-tshirt.webp",
  "/images/products/girl/half%20tshirt": "/images/products/girl/half-tshirt.webp",
  "/images/products/girl/jacket": "/images/products/girl/jacket.webp",
  "/images/products/girl/jacket 2": "/images/products/girl/jacket-2.webp",
  "/images/products/girl/jacket%202": "/images/products/girl/jacket-2.webp",
  "/images/products/girl/jeans": "/images/products/girl/jeans.webp",
  "/images/products/girl/tshirt": "/images/products/girl/tshirt.webp",
  "/images/products/kid/jacket": "/images/products/kid/jacket.webp",
  "/images/products/kid/jacket 2": "/images/products/kid/jacket-2.webp",
  "/images/products/kid/jacket%202": "/images/products/kid/jacket-2.webp",
  "/images/products/kid/jeans": "/images/products/kid/jeans.avif",
  "/images/products/kid/shirt": "/images/products/kid/shirt.webp",
  "/images/products/kid/thsirt": "/images/products/kid/tshirt.webp",
  "/images/products/kid/OIP.webp": "/images/products/kid/shirt.webp",
  "/images/products/men/jacket": "/images/products/men/jacket.webp",
  "/images/products/men/jeans": "/images/products/men/jeans.webp",
  "/images/products/men/pant": "/images/products/men/pant.webp",
  "/images/products/men/Tshirt": "/images/products/men/tshirt.webp",
  "/images/products/men/download (1).webp": "/images/products/men/download-1.webp",
  "/images/products/men/download%20(1).webp": "/images/products/men/download-1.webp",
  "/images/products/men/download (2).webp": "/images/products/men/download-2.webp",
  "/images/products/men/download%20(2).webp": "/images/products/men/download-2.webp",
  "/images/products/women/2": "/images/products/women/top-2.webp",
  "/images/products/women/jacket": "/images/products/women/jacket.webp",
  "/images/products/women/jeans": "/images/products/women/jeans.webp",
  "/images/products/women/shirt": "/images/products/women/shirt.webp",
  "/images/products/women/shirt 2": "/images/products/women/shirt-2.webp",
  "/images/products/women/shirt%202": "/images/products/women/shirt-2.webp",
};

/** Resolve backend upload paths and legacy static paths safely. */
export function resolveImage(value) {
  const image = String(value ?? "").trim();
  if (!image) return "";

  if (LEGACY_IMAGE_MAP[image]) {
    return LEGACY_IMAGE_MAP[image];
  }

  try {
    const decoded = decodeURIComponent(image);
    if (LEGACY_IMAGE_MAP[decoded]) {
      return LEGACY_IMAGE_MAP[decoded];
    }
  } catch {
    // Ignore malformed URI sequences and keep the original string.
  }

  if (image.startsWith("/uploads/")) {
    return `${API_BASE.replace(/\/api\/v1\/?$/, "")}${image}`;
  }

  return image;
}

export const CATEGORY_FALLBACK_IMAGES = {
  men: "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp",
  women: "/images/products/women/pexels-arina-dmitrieva-66352626-14440412.jpg",
  kids: "/images/products/kid/tshirt.webp",
  boys: "/images/products/kid/shirt.webp",
  girls: "/images/products/girl/frock.webp",
  accessories: "/hero/cat-accessories-centered.webp",
};

const CATEGORY_FALLBACK_LIST = [
  CATEGORY_FALLBACK_IMAGES.men,
  CATEGORY_FALLBACK_IMAGES.women,
  CATEGORY_FALLBACK_IMAGES.kids,
  CATEGORY_FALLBACK_IMAGES.girls,
  CATEGORY_FALLBACK_IMAGES.accessories,
];

/** Pick a verified category cover image matching the category slug or name. */
export function getCategoryFallbackImage(slugOrName = "", index = 0) {
  const key = String(slugOrName ?? "")
    .trim()
    .toLowerCase();

  if (key.includes("women")) return CATEGORY_FALLBACK_IMAGES.women;
  if (key.includes("girl")) return CATEGORY_FALLBACK_IMAGES.girls;
  if (key.includes("boy")) return CATEGORY_FALLBACK_IMAGES.boys;
  if (key.includes("kid") || key.includes("baby")) return CATEGORY_FALLBACK_IMAGES.kids;
  if (key.includes("accessor") || key.includes("bag") || key.includes("belt") || key.includes("cap")) {
    return CATEGORY_FALLBACK_IMAGES.accessories;
  }
  if (key.includes("men")) return CATEGORY_FALLBACK_IMAGES.men;

  if (key.includes("frock") || key.includes("dress")) {
    return "/images/products/women/pexels-mart-production-9558711.jpg";
  }
  if (key.includes("kurti") || key.includes("saree")) {
    return "/images/products/women/pexels-maghfira-deandra-44055986-7417471.jpg";
  }
  if (key.includes("top")) return "/images/products/women/pexels-izafi-18600910.jpg";
  if (key.includes("jacket")) return "/images/products/men/jacket.webp";
  if (key.includes("jean")) return "/images/products/men/jeans.webp";
  if (key.includes("trouser") || key.includes("pant")) return "/images/products/men/pant.webp";
  if (key.includes("t-shirt") || key.includes("tshirt")) return "/images/products/men/tshirt.webp";
  if (key.includes("shirt")) return CATEGORY_FALLBACK_IMAGES.men;

  return CATEGORY_FALLBACK_LIST[Math.abs(index) % CATEGORY_FALLBACK_LIST.length];
}

const PRODUCT_POOLS = {
  girls: {
    frock: ["/images/products/girl/frock.webp"],
    jacket: ["/images/products/girl/jacket.webp", "/images/products/girl/jacket-2.webp"],
    jeans: ["/images/products/girl/jeans.webp"],
    tee: ["/images/products/girl/half-tshirt.webp", "/images/products/girl/tshirt.webp"],
    default: [
      "/images/products/girl/frock.webp",
      "/images/products/girl/tshirt.webp",
      "/images/products/girl/half-tshirt.webp",
      "/images/products/girl/jacket.webp",
    ],
  },
  kids: {
    jacket: ["/images/products/kid/jacket.webp", "/images/products/kid/jacket-2.webp"],
    jeans: ["/images/products/kid/jeans.avif"],
    tee: ["/images/products/kid/tshirt.webp"],
    shirt: ["/images/products/kid/shirt.webp"],
    default: [
      "/images/products/kid/tshirt.webp",
      "/images/products/kid/shirt.webp",
      "/images/products/kid/jacket.webp",
      "/images/products/kid/jacket-2.webp",
    ],
  },
  women: {
    dress: [
      "/images/products/women/pexels-arina-dmitrieva-66352626-14440412.jpg",
      "/images/products/women/pexels-mart-production-9558711.jpg",
    ],
    kurti: ["/images/products/women/pexels-maghfira-deandra-44055986-7417471.jpg"],
    jacket: ["/images/products/women/jacket.webp", "/images/products/women/top-2.webp"],
    jeans: ["/images/products/women/jeans.webp"],
    shirt: ["/images/products/women/shirt.webp", "/images/products/women/shirt-2.webp"],
    top: [
      "/images/products/women/pexels-izafi-18600910.jpg",
      "/images/products/women/pexels-nguyendesigner-17293344.jpg",
    ],
    default: [
      "/images/products/women/shirt-2.webp",
      "/images/products/women/pexels-izafi-18600910.jpg",
      "/images/products/women/jacket.webp",
      "/images/products/women/pexels-mart-production-9558711.jpg",
    ],
  },
  men: {
    hoodie: [
      "/images/products/men/white-hoodie-mockup-on-a-hanger-photo.jpg",
      "/images/products/men/download-1.webp",
    ],
    jacket: ["/images/products/men/jacket.webp", "/hero/bomber-jacket.webp", "/hero/overshirt.webp"],
    jeans: ["/images/products/men/jeans.webp"],
    pant: ["/images/products/men/pant.webp"],
    tee: [
      "/images/products/men/tshirt.webp",
      "/images/products/men/simple-white-t-shirt-on-soft-blue-background-ai-generative-free-photo.jpg",
      "/images/products/men/51rkKPruYvL.jpg",
    ],
    shirt: [
      "/images/products/men/2-8.jpg",
      "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp",
      "/images/products/men/corridor-nyc-designer-Army-Double-Cloth-Short-Sleeve-Shirt.webp",
    ],
    knit: ["/images/products/men/download-2.webp", "/hero/merino-knit-sweater.webp"],
    default: [
      "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp",
      "/images/products/men/2-8.jpg",
      "/images/products/men/jacket.webp",
      "/images/products/men/tshirt.webp",
    ],
  },
};

function stableHash(input) {
  const str = String(input ?? "default");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Returns an authentic local product image matched to the item's audience
 * and garment type whenever a stored image is missing or fails to load.
 */
export function getFallbackProductImage(product) {
  const categoryName =
    typeof product?.categoryId === "object" ? product.categoryId?.name : product?.category;
  const subcategoryName =
    typeof product?.subcategoryId === "object" ? product.subcategoryId?.name : "";
  const tagsText = Array.isArray(product?.tags) ? product.tags.join(" ") : "";

  const text = [
    product?.name,
    product?.slug,
    product?.sku,
    categoryName,
    subcategoryName,
    tagsText,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  let audience = "men";
  if (/\bgirl(s)?\b|\bgr-/.test(text)) {
    audience = "girls";
  } else if (/\bkid(s)?\b|\bboy(s)?\b|\bbaby\b|\bkd-/.test(text)) {
    audience = "kids";
  } else if (/\bwomen\b|\bwoman\b|\bladies\b|\bkurti\b|\bfrock\b|\bsaree\b|\bwm-/.test(text)) {
    audience = "women";
  }

  const pools = PRODUCT_POOLS[audience];
  let pool = pools.default;

  if (audience === "girls") {
    if (/(frock|dress)/.test(text)) pool = pools.frock;
    else if (/(jacket|coat|hood)/.test(text)) pool = pools.jacket;
    else if (/(jean|denim|pant)/.test(text)) pool = pools.jeans;
    else if (/(tee|t-shirt|tshirt|half|top)/.test(text)) pool = pools.tee;
  } else if (audience === "kids") {
    if (/(jacket|bomber|puffer|hood)/.test(text)) pool = pools.jacket;
    else if (/(jean|denim|pant)/.test(text)) pool = pools.jeans;
    else if (/(tee|t-shirt|tshirt|crewneck)/.test(text)) pool = pools.tee;
    else if (/(shirt|outfit|set)/.test(text)) pool = pools.shirt;
  } else if (audience === "women") {
    if (/(dress|gown|midi)/.test(text)) pool = pools.dress;
    else if (/(kurti|ethnic|saree)/.test(text)) pool = pools.kurti;
    else if (/(jacket|coat|blazer|trench)/.test(text)) pool = pools.jacket;
    else if (/(jean|denim|trouser|pant)/.test(text)) pool = pools.jeans;
    else if (/(shirt|poplin|linen|button)/.test(text)) pool = pools.shirt;
    else if (/(top|blouse|knit)/.test(text)) pool = pools.top;
  } else {
    if (/hoodie/.test(text)) pool = pools.hoodie;
    else if (/(jacket|coat|bomber|overshirt|layer)/.test(text)) pool = pools.jacket;
    else if (/(jean|denim)/.test(text)) pool = pools.jeans;
    else if (/(chino|trouser|pant)/.test(text)) pool = pools.pant;
    else if (/(knit|sweater|pullover|cardigan)/.test(text)) pool = pools.knit;
    else if (/(tee|t-shirt|tshirt|crewneck|lounge)/.test(text)) pool = pools.tee;
    else if (/(shirt|oxford|polo|stripe)/.test(text)) pool = pools.shirt;
  }

  const key = product?._id || product?.slug || product?.name || "default";
  return pool[stableHash(key) % pool.length];
}
