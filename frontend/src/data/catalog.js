import { MOCK_TRENDING_PRODUCTS } from "@/data/homeShowcase";
import { OUTFIT_TABS } from "@/data/outfits";

function parsePrice(value, fallback = 2499) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const digits = String(value ?? "").replace(/[^\d.]/g, "");
  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function buildDescription(summary, craftNote) {
  return `<p>${summary}</p><p>${craftNote}</p>`;
}

export const RAW_GALLERY_BY_SLUG = {
  // Men
  "sandstone-fleece-hoodie": [
    "/raw/men/Beige_hoodie_wear.png",
    "/raw/men/Beige_hoodie_front.png",
    "/raw/men/Beige_hoodie_back.png",
  ],
  "oatmeal-linen-shirt": [
    "/raw/men/Beigeshirt_wear.png",
    "/raw/men/Beigeshirt_front.png",
    "/raw/men/Beigeshirt_back.png",
  ],
  "signature-black-bomber": [
    "/raw/men/black_jacket_wear.png",
    "/raw/men/black_jacket_front.png",
    "/raw/men/black_jacket_back.png",
  ],
  "olive-utility-jacket": [
    "/raw/men/olive_jacket_wear.png",
    "/raw/men/olive_jacket_front.png",
    "/raw/men/olive_jacket_back.png",
  ],
  "tailored-wool-overcoat": [
    "/raw/men/Overcoat_wear.png",
    "/raw/men/Overcoat_front.png",
    "/raw/men/Overcoat_back.png",
  ],
  "slate-blue-knit": [
    "/raw/men/sweater_blue_wear.png",
    "/raw/men/sweater_blue_front.png",
    "/raw/men/sweater_blue_back.png",
  ],
  // Women
  "sculpted-studio-shirt": [
    "/raw/women/back_ghost_women_wear.png",
    "/raw/women/back_ghost_women_front.png",
    "/raw/women/back_ghost_women_back.png",
  ],
  "warm-sand-knit": [
    "/raw/women/beige_swet_wear.png",
    "/raw/women/beige_swet_front.png",
    "/raw/women/beigt_swet_back.png",
  ],
  "structured-blazer": [
    "/raw/women/Blazer_wear.png",
    "/raw/women/Blazer_front.png",
    "/raw/women/Blazer_back.png",
  ],
  "atelier-long-coat": [
    "/raw/women/coat_wear_women.png",
    "/raw/women/Coat_front_women.png",
    "/raw/women/coat_back_women.png",
  ],
  "relaxed-crew-tee": [
    "/raw/women/Half_tshirt_wear.png",
    "/raw/women/Half_tshirt_front.png",
    "/raw/women/Half_thsirt_back.png",
  ],
  "crisp-poplin-shirt": [
    "/raw/women/shirt_wear.png",
    "/raw/women/Shirt_front.png",
    "/raw/women/Shirt_back.png",
  ],
  // Boys
  "indigo-denim-jacket": [
    "/raw/boy/Denim_jacket_wear.png",
    "/raw/boy/Denim_jacket_front.png",
    "/raw/boy/Denim_jacket_back.png",
  ],
  "forest-bomber-jacket": [
    "/raw/boy/Green_bomber_jacket_wear.png",
    "/raw/boy/Green_bomber_jacket_front.png",
  ],
  "heather-grey-hoodie": [
    "/raw/boy/grey_hoodie_wear.png",
    "/raw/boy/grey_hoodie_front.png",
    "/raw/boy/grey_hoodie_back.png",
  ],
  "mustard-fleece-pullover": [
    "/raw/boy/mustard_wear.png",
    "/raw/boy/mustard_front.png",
    "/raw/boy/mustard_back.png",
  ],
  "navy-crew-sweatshirt": [
    "/raw/boy/navy_sweatshirt_wear.png",
    "/raw/boy/navy_sweatshirt_front.png",
    "/raw/boy/navy_sweatshirt_back.png",
  ],
  "ochre-parka-jacket": [
    "/raw/boy/yellow_jacket_wear.png",
    "/raw/boy/yellow_jacket_front.png",
    "/raw/boy/yellow_jacket_back.png",
  ],
  // Girls
  "cream-bomber-jacket": [
    "/raw/girl/Cream_bomber_jacket_wear.png",
    "/raw/girl/Cream_bomber_jacket_front.png",
    "/raw/girl/Cream_bomber_jacket_back.png",
  ],
  "sage-quilted-gilet": [
    "/raw/girl/green_halfjacket_wear.png",
    "/raw/girl/green_halfjacket_front.png",
    "/raw/girl/green_halfjacket_back.png",
  ],
  "rose-fleece-hoodie": [
    "/raw/girl/pink_hoodie_wear.png",
    "/raw/girl/pink_hoodie_front.png",
    "/raw/girl/pink_hoodie_back.png",
  ],
  "blush-ribbed-sweater": [
    "/raw/girl/Pink_swet_wear.png",
    "/raw/girl/Pink_swet_front.png",
    "/raw/girl/Pink_swet_back.png",
  ],
  "sunbeam-longline-coat": [
    "/raw/girl/yellow_longjacket_wear.png",
    "/raw/girl/yellow_longjacket_front.png",
    "/raw/girl/yellow_longjacket_back.png",
  ],
  "girls-vintage-denim-jacket": [
    "/raw/girl/Denim_jacket_front.png",
    "/raw/girl/Denim_jacket_back.png",
  ],
};

export const FALLBACK_CATEGORIES = [
  { _id: "cat-women", name: "Women", slug: "women", children: [] },
  { _id: "cat-men", name: "Men", slug: "men", children: [] },
  {
    _id: "cat-kids",
    name: "Kids",
    slug: "kids",
    children: [
      { _id: "cat-boys", name: "Boys", slug: "boys", children: [] },
      { _id: "cat-girls", name: "Girls", slug: "girls", children: [] },
    ],
  },
  { _id: "cat-accessories", name: "Accessories", slug: "accessories", children: [] },
];

const DEFAULT_SIZES_BY_CATEGORY = {
  Women: ["XS", "S", "M", "L"],
  Men: ["S", "M", "L", "XL"],
  Boys: ["4Y", "6Y", "8Y", "10Y"],
  Girls: ["4Y", "6Y", "8Y", "10Y"],
  Kids: ["4Y", "6Y", "8Y", "10Y"],
  Accessories: ["One Size"],
};

const TRENDING_ENRICHMENTS = {
  "indigo-melange-oxford-shirt": {
    sku: "LL-MN-OX01",
    brandName: "Loom & Line",
    shortDescription:
      "Tailored indigo melange oxford woven from breathable 100% combed long-staple cotton.",
    description: buildDescription(
      "Cut for crisp everyday structure, our Indigo Melange Oxford pairs a soft enzyme garment wash with a clean button-down collar that holds its line from morning commute to evening plans.",
      "Finished with corozo nut buttons, single-needle side seams, and a curved shirttail hem for tucked or untucked styling.",
    ),
    tags: ["Oxford", "100% Cotton", "Everyday Tailoring"],
    soldCount: 148,
  },
  "warm-sand-ribbed-knit-top": {
    sku: "LL-WM-RK02",
    brandName: "Loom & Line",
    shortDescription:
      "Soft fine-gauge ribbed knit top in warm sand with sculpted neckline and breathable drape.",
    description: buildDescription(
      "Knitted in a springy cotton-modal rib that hugs lightly without clinging, this studio knit elevates tailored trousers, pleated skirts, and weekend denim alike.",
      "Pre-washed to prevent pilling and shaped at the shoulder for an effortless clean silhouette.",
    ),
    tags: ["Knitwear", "Breathable", "Studio Edit"],
    soldCount: 112,
  },
  "oatmeal-tailored-trench-coat": {
    sku: "LL-WM-TR03",
    brandName: "Monarch",
    shortDescription:
      "Longline oatmeal trench crafted in water-repellent brushed twill with storm flaps and horn buttons.",
    description: buildDescription(
      "Designed to anchor transitional dressing, our Oatmeal Tailored Trench drapes smoothly over knits and shirting with a self-tie waist belt and deep welt pockets.",
      "Half-lined in breathable cupro twill with reinforced felled seams for effortless movement.",
    ),
    tags: ["Outerwear", "Trench", "Atelier Edit"],
    soldCount: 89,
  },
  "army-olive-utility-overshirt": {
    sku: "LL-MN-OV04",
    brandName: "MCS",
    shortDescription:
      "Textured army-olive double-cloth overshirt built for warm-weather layering and crisp drape.",
    description: buildDescription(
      "Woven on shuttle-inspired looms in breathable double-cloth cotton, this relaxed camp-collar overshirt brings understated texture to tees and trousers.",
      "Detailed with twin chest pockets, tonal stitching, and matte horn buttons.",
    ),
    tags: ["Overshirt", "Double-Cloth", "Utility"],
    soldCount: 96,
  },
  "kids-all-weather-bomber-jacket": {
    sku: "LL-KD-BM05",
    brandName: "Denim Co",
    shortDescription:
      "Durable kids all-weather denim bomber with soft jersey lining and ribbed storm cuffs.",
    description: buildDescription(
      "Built for school mornings and playground energy, this versatile bomber pairs wind-resistant indigo cotton shell with a warm breathable lining.",
      "Finished with an easy-glide zipper, angled handwarmer pockets, and durable rib trims.",
    ),
    tags: ["Kids", "Bomber", "All-Weather"],
    soldCount: 134,
  },
  "enzyme-wash-sky-chambray-shirt": {
    sku: "LL-WM-CH06",
    brandName: "Loom & Line",
    shortDescription:
      "Featherweight sky-blue chambray shirt with relaxed shoulders and a soft enzyme-washed finish.",
    description: buildDescription(
      "Spun from fine-yarn organic cotton chambray, this timeless button-up softens further with every wash while retaining crisp collar structure.",
      "Tailored with box-pleat back yoke and mother-of-pearl style buttons.",
    ),
    tags: ["Chambray", "Organic Cotton", "Best Seller"],
    soldCount: 121,
  },
  "charcoal-merino-knit-pullover": {
    sku: "LL-MN-MK07",
    brandName: "Modella",
    shortDescription:
      "Extrafine charcoal knit pullover engineered for lightweight warmth and clean layering.",
    description: buildDescription(
      "Crafted from temperature-regulating merino-blend yarns in a refined charcoal tone, this crewneck sits neatly under overcoats or solo with tailored chinos.",
      "Ribbed collar, cuffs, and hem recover smoothly after every wear.",
    ),
    tags: ["Merino", "Knitwear", "Winter Layer"],
    soldCount: 78,
  },
  "summer-cotton-floral-dress": {
    sku: "LL-GR-DR08",
    brandName: "Modella",
    shortDescription:
      "Breezy 100% combed cotton floral frock with soft lining and gathered waist for all-day play.",
    description: buildDescription(
      "Designed for sunny afternoons and family celebrations, this breathable cotton dress combines a gentle flared skirt with skin-friendly soft inner lining.",
      "Easy back closure and machine-washable colourfast print.",
    ),
    tags: ["Girls", "100% Cotton", "Summer Edit"],
    soldCount: 105,
  },
};

export const SHOWCASE_PRODUCTS = [
  // Hero & Signature Outerwear Pieces
  {
    _id: "show-olive-utility-jacket",
    name: "Olive Utility Jacket",
    slug: "olive-utility-jacket",
    sku: "LL-MN-OU01",
    regularPrice: 5499,
    discountedPrice: 4499,
    stock: 16,
    isFeatured: true,
    isBestSeller: true,
    ratingAverage: 4.9,
    reviewCount: 38,
    soldCount: 94,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "Loom & Line" },
    images: [
      "/assets/outfits/men/olive_jacket_wear.png",
      "/cutouts/public/cutouts/olive_jacket_front.png",
      "/assets/outfits/men/olive_jacket_front.png",
    ],
    shortDescription:
      "Structured olive cotton-twill utility jacket engineered for transitional weather and daily movement.",
    description: buildDescription(
      "Cut from heavyweight garment-dyed organic cotton twill, the Olive Utility Jacket balances rugged field-jacket utility with refined tailored lines.",
      "Features concealed storm placket, four gusseted utility pockets, adjustable button cuffs, and breathable cotton poplin lining.",
    ),
    tags: ["Hero Edit", "Outerwear", "Cotton Twill"],
    hasVariants: true,
    variants: [
      { sku: "LL-OU-OLV-S", size: "S", color: "Olive", stock: 4, isEnabled: true },
      { sku: "LL-OU-OLV-M", size: "M", color: "Olive", stock: 5, isEnabled: true },
      { sku: "LL-OU-OLV-L", size: "L", color: "Olive", stock: 4, isEnabled: true },
      { sku: "LL-OU-OLV-XL", size: "XL", color: "Olive", stock: 3, isEnabled: true },
    ],
  },
  {
    _id: "show-signature-black-bomber",
    name: "Signature Black Bomber",
    slug: "signature-black-bomber",
    sku: "LL-MN-BB02",
    regularPrice: 5999,
    discountedPrice: 4999,
    stock: 14,
    isFeatured: true,
    isBestSeller: true,
    ratingAverage: 4.9,
    reviewCount: 44,
    soldCount: 118,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "Loom & Line" },
    images: [
      "/assets/outfits/men/black_jacket_wear.png",
      "/cutouts/public/cutouts/black_jacket_front.png",
      "/assets/outfits/men/black_jacket_front.png",
    ],
    shortDescription:
      "Streamlined matte-black bomber jacket with weather-resistant shell and structured rib trims.",
    description: buildDescription(
      "Our Signature Black Bomber refines the classic flight silhouette with a clean minimalist front, smooth two-way metal zip, and a subtly cropped waist that layers cleanly over tees and knitwear.",
      "Water-repellent recycled matte shell lined with quilted breathable satin.",
    ),
    tags: ["Hero Edit", "Bomber", "Signature"],
    hasVariants: true,
    variants: [
      { sku: "LL-BB-BLK-S", size: "S", color: "Black", stock: 3, isEnabled: true },
      { sku: "LL-BB-BLK-M", size: "M", color: "Black", stock: 5, isEnabled: true },
      { sku: "LL-BB-BLK-L", size: "L", color: "Black", stock: 4, isEnabled: true },
      { sku: "LL-BB-BLK-XL", size: "XL", color: "Black", stock: 2, isEnabled: true },
    ],
  },
  {
    _id: "show-cream-bomber-jacket",
    name: "Cream Bomber Jacket",
    slug: "cream-bomber-jacket",
    sku: "LL-GR-CB03",
    regularPrice: 2499,
    discountedPrice: 1999,
    stock: 18,
    isFeatured: true,
    isNewArrival: true,
    ratingAverage: 4.8,
    reviewCount: 29,
    soldCount: 83,
    categoryId: { name: "Girls", slug: "girls" },
    brandId: { name: "Modella" },
    images: [
      "/assets/outfits/girl/Cream_bomber_jacket_wear.png",
      "/cutouts/public/cutouts/Cream_bomber_jacket_front.png",
      "/assets/outfits/girl/Cream_bomber_jacket_front.png",
    ],
    shortDescription:
      "Soft cream padded bomber crafted for lightweight warmth, easy movement, and crisp everyday style.",
    description: buildDescription(
      "Designed in warm ivory cream with tonal ribbed collar and cuffs, this cozy girls' bomber layers effortlessly over dresses, sweaters, and tees.",
      "Soft brushed cotton inner lining and durable snag-free zip closure.",
    ),
    tags: ["Hero Edit", "Girls", "Outerwear"],
    hasVariants: true,
    variants: [
      { sku: "LL-CB-CRM-4Y", size: "4Y", color: "Cream", stock: 4, isEnabled: true },
      { sku: "LL-CB-CRM-6Y", size: "6Y", color: "Cream", stock: 5, isEnabled: true },
      { sku: "LL-CB-CRM-8Y", size: "8Y", color: "Cream", stock: 5, isEnabled: true },
      { sku: "LL-CB-CRM-10Y", size: "10Y", color: "Cream", stock: 4, isEnabled: true },
    ],
  },
  {
    _id: "show-structured-blazer",
    name: "Structured Blazer",
    slug: "structured-blazer",
    sku: "LL-WM-BZ04",
    regularPrice: 5299,
    discountedPrice: 4299,
    stock: 12,
    isFeatured: true,
    isBestSeller: true,
    ratingAverage: 4.9,
    reviewCount: 33,
    soldCount: 74,
    categoryId: { name: "Women", slug: "women" },
    brandId: { name: "Loom & Line" },
    images: [
      "/assets/outfits/women/Blazer_wear.png",
      "/cutouts/public/cutouts/Blazer_front.png",
      "/assets/outfits/women/Blazer_front.png",
    ],
    shortDescription:
      "Tailored single-breasted blazer with soft shoulder architecture and breathable studio drape.",
    description: buildDescription(
      "Cut for sharp proportion without stiffness, the Structured Blazer transitions effortlessly from studio workdays to evening outings.",
      "Woven in a crease-resistant wool-cotton blend with clean notch lapels and internal welt pocket.",
    ),
    tags: ["Hero Edit", "Tailoring", "Women"],
    hasVariants: true,
    variants: [
      { sku: "LL-BZ-CHR-XS", size: "XS", color: "Charcoal", stock: 3, isEnabled: true },
      { sku: "LL-BZ-CHR-S", size: "S", color: "Charcoal", stock: 4, isEnabled: true },
      { sku: "LL-BZ-CHR-M", size: "M", color: "Charcoal", stock: 3, isEnabled: true },
      { sku: "LL-BZ-CHR-L", size: "L", color: "Charcoal", stock: 2, isEnabled: true },
    ],
  },
  {
    _id: "show-indigo-denim-jacket",
    name: "Indigo Denim Jacket",
    slug: "indigo-denim-jacket",
    sku: "LL-BY-DJ05",
    regularPrice: 2399,
    discountedPrice: 1899,
    stock: 20,
    isFeatured: true,
    isNewArrival: true,
    ratingAverage: 4.8,
    reviewCount: 26,
    soldCount: 91,
    categoryId: { name: "Boys", slug: "boys" },
    brandId: { name: "Denim Co" },
    images: [
      "/assets/outfits/boy/Denim_jacket_wear.png",
      "/cutouts/public/cutouts/Denim_jacket_front.png",
      "/assets/outfits/boy/Denim_jacket_front.png",
    ],
    shortDescription:
      "Classic indigo washed denim jacket built with stretch comfort and antique brass hardware.",
    description: buildDescription(
      "A timeless layering staple for active days, washed for immediate softness while keeping crisp seam structure and twin flap chest pockets.",
      "Crafted in mid-weight cotton stretch denim for unrestricted movement.",
    ),
    tags: ["Hero Edit", "Denim", "Boys"],
    hasVariants: true,
    variants: [
      { sku: "LL-DJ-IND-4Y", size: "4Y", color: "Indigo", stock: 5, isEnabled: true },
      { sku: "LL-DJ-IND-6Y", size: "6Y", color: "Indigo", stock: 6, isEnabled: true },
      { sku: "LL-DJ-IND-8Y", size: "8Y", color: "Indigo", stock: 5, isEnabled: true },
      { sku: "LL-DJ-IND-10Y", size: "10Y", color: "Indigo", stock: 4, isEnabled: true },
    ],
  },

  // HangerScrollRail Products (7 items)
  {
    _id: "show-bone-cotton-overshirt",
    name: "Bone Cotton Overshirt",
    slug: "bone-cotton-overshirt",
    sku: "LL-HR-OV01",
    regularPrice: 3999,
    discountedPrice: 3499,
    stock: 15,
    isNewArrival: true,
    ratingAverage: 4.8,
    reviewCount: 21,
    soldCount: 64,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "Loom & Line" },
    images: ["/hero/overshirt.webp", "/multi_pic_hanger/ezgif-frame-001.jpg"],
    shortDescription:
      "Structured twin-pocket overshirt in 100% brushed cotton twill for effortless everyday layering.",
    description: buildDescription(
      "Designed as the bridge between crisp shirting and light outerwear, the Bone Cotton Overshirt drapes in a relaxed boxy cut with reinforced twin patch pockets.",
      "Crafted from 100% brushed organic cotton twill with matte corozo buttons.",
    ),
    tags: ["Curated Rail", "Overshirt", "Brushed Twill"],
    hasVariants: true,
    variants: [
      { sku: "LL-HR-OV-S", size: "S", color: "Beige", stock: 4, isEnabled: true },
      { sku: "LL-HR-OV-M", size: "M", color: "Beige", stock: 5, isEnabled: true },
      { sku: "LL-HR-OV-L", size: "L", color: "Beige", stock: 4, isEnabled: true },
      { sku: "LL-HR-OV-XL", size: "XL", color: "Beige", stock: 2, isEnabled: true },
    ],
  },
  {
    _id: "show-stone-linen-camp-shirt",
    name: "Stone Linen Camp Shirt",
    slug: "stone-linen-camp-shirt",
    sku: "LL-HR-CS02",
    regularPrice: 3199,
    discountedPrice: 2799,
    stock: 19,
    isNewArrival: true,
    ratingAverage: 4.7,
    reviewCount: 17,
    soldCount: 57,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "Loom & Line" },
    images: ["/assets/outfits/men/Beigeshirt_front.png", "/multi_pic_hanger/ezgif-frame-007.jpg"],
    shortDescription:
      "Breathable open-collar camp shirt woven in airy linen-cotton blend for crisp warm-weather drape.",
    description: buildDescription(
      "Tailored with an easy straight silhouette and relaxed resort collar, this stone-toned camp shirt stays cool and structured from afternoon errands to coastal evenings.",
      "Linen-cotton weave pre-washed for an immediate lived-in handfeel.",
    ),
    tags: ["Curated Rail", "Linen Blend", "Shirts"],
    hasVariants: true,
    variants: [
      { sku: "LL-HR-CS-S", size: "S", color: "Sand", stock: 4, isEnabled: true },
      { sku: "LL-HR-CS-M", size: "M", color: "Sand", stock: 6, isEnabled: true },
      { sku: "LL-HR-CS-L", size: "L", color: "Sand", stock: 5, isEnabled: true },
      { sku: "LL-HR-CS-XL", size: "XL", color: "Sand", stock: 4, isEnabled: true },
    ],
  },
  {
    _id: "show-olive-canvas-chore-jacket",
    name: "Olive Canvas Chore Jacket",
    slug: "olive-canvas-chore-jacket",
    sku: "LL-HR-CJ03",
    regularPrice: 5499,
    discountedPrice: 4899,
    stock: 11,
    isBestSeller: true,
    ratingAverage: 4.9,
    reviewCount: 25,
    soldCount: 68,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "MCS" },
    images: ["/assets/outfits/men/olive_jacket_front.png", "/multi_pic_hanger/ezgif-frame-013.jpg"],
    shortDescription:
      "Utilitarian workwear chore jacket in heavyweight organic canvas with deep patch pockets.",
    description: buildDescription(
      "Rooted in classic French atelier workwear, our Chore Jacket pairs sturdy 11 oz organic cotton canvas with triple-stitched seams and generous lower patch pockets.",
      "Engineered to soften and mould to your shoulders with every season.",
    ),
    tags: ["Curated Rail", "Workwear", "Organic Canvas"],
    hasVariants: true,
    variants: [
      { sku: "LL-HR-CJ-S", size: "S", color: "Olive", stock: 3, isEnabled: true },
      { sku: "LL-HR-CJ-M", size: "M", color: "Olive", stock: 4, isEnabled: true },
      { sku: "LL-HR-CJ-L", size: "L", color: "Olive", stock: 2, isEnabled: true },
      { sku: "LL-HR-CJ-XL", size: "XL", color: "Olive", stock: 2, isEnabled: true },
    ],
  },
  {
    _id: "show-charcoal-wool-overcoat",
    name: "Charcoal Wool Overcoat",
    slug: "charcoal-wool-overcoat",
    sku: "LL-HR-OC04",
    regularPrice: 9999,
    discountedPrice: 8999,
    stock: 8,
    isFeatured: true,
    ratingAverage: 4.9,
    reviewCount: 19,
    soldCount: 42,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "Monarch" },
    images: ["/hero/tailored-overcoat.webp", "/multi_pic_hanger/ezgif-frame-019.jpg"],
    shortDescription:
      "Longline notch-lapel overcoat cut from double-faced wool blend for crisp proportion and warmth.",
    description: buildDescription(
      "Sculpted for clean vertical lines over knitwear or suiting, the Charcoal Wool Overcoat pairs double-faced brushed wool with satin sleeve lining and concealed horn closures.",
      "Tailored mid-calf silhouette with single back vent for effortless stride.",
    ),
    tags: ["Curated Rail", "Wool Blend", "Atelier Edit"],
    hasVariants: true,
    variants: [
      { sku: "LL-HR-OC-S", size: "S", color: "Charcoal", stock: 2, isEnabled: true },
      { sku: "LL-HR-OC-M", size: "M", color: "Charcoal", stock: 3, isEnabled: true },
      { sku: "LL-HR-OC-L", size: "L", color: "Charcoal", stock: 2, isEnabled: true },
      { sku: "LL-HR-OC-XL", size: "XL", color: "Charcoal", stock: 1, isEnabled: true },
    ],
  },
  {
    _id: "show-navy-merino-cable-knit",
    name: "Navy Merino Cable Knit",
    slug: "navy-merino-cable-knit",
    sku: "LL-HR-CK05",
    regularPrice: 4799,
    discountedPrice: 4299,
    stock: 14,
    isNewArrival: true,
    ratingAverage: 4.8,
    reviewCount: 23,
    soldCount: 59,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "Loom & Line" },
    images: ["/hero/merino-knit-sweater.webp", "/multi_pic_hanger/ezgif-frame-025.jpg"],
    shortDescription:
      "Heritage cable-knit sweater spun from extrafine merino wool for warmth without excess bulk.",
    description: buildDescription(
      "Knitted in three-dimensional fisherman cable stitch from 100% extrafine Australian merino, offering breathable insulation that feels remarkably light.",
      "Linked-by-hand crew neckline with durable ribbed cuffs and waistband.",
    ),
    tags: ["Curated Rail", "Merino Wool", "Knitwear"],
    hasVariants: true,
    variants: [
      { sku: "LL-HR-CK-S", size: "S", color: "Navy", stock: 3, isEnabled: true },
      { sku: "LL-HR-CK-M", size: "M", color: "Navy", stock: 5, isEnabled: true },
      { sku: "LL-HR-CK-L", size: "L", color: "Navy", stock: 4, isEnabled: true },
      { sku: "LL-HR-CK-XL", size: "XL", color: "Navy", stock: 2, isEnabled: true },
    ],
  },
  {
    _id: "show-rust-corduroy-shirt-jacket",
    name: "Rust Corduroy Shirt Jacket",
    slug: "rust-corduroy-shirt-jacket",
    sku: "LL-HR-SJ06",
    regularPrice: 4999,
    discountedPrice: 4499,
    stock: 12,
    isNewArrival: true,
    ratingAverage: 4.8,
    reviewCount: 16,
    soldCount: 47,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "MCS" },
    images: ["/images/products/men/jacket.webp", "/multi_pic_hanger/ezgif-frame-031.jpg"],
    shortDescription:
      "Soft-ribbed 8-wale cotton corduroy overshirt bridging mid-weight shirting and outerwear.",
    description: buildDescription(
      "Cut from plush 8-wale combed cotton corduroy in warm terracotta-rust, this versatile layer adds rich tactile warmth over tees and rollnecks.",
      "Finished with side-entry hand pockets and sturdy horn buttons.",
    ),
    tags: ["Curated Rail", "Corduroy", "Layering"],
    hasVariants: true,
    variants: [
      { sku: "LL-HR-SJ-S", size: "S", color: "Brown", stock: 3, isEnabled: true },
      { sku: "LL-HR-SJ-M", size: "M", color: "Brown", stock: 4, isEnabled: true },
      { sku: "LL-HR-SJ-L", size: "L", color: "Brown", stock: 3, isEnabled: true },
      { sku: "LL-HR-SJ-XL", size: "XL", color: "Brown", stock: 2, isEnabled: true },
    ],
  },
  {
    _id: "show-black-matte-bomber-jacket",
    name: "Black Matte Bomber Jacket",
    slug: "black-matte-bomber-jacket",
    sku: "LL-HR-BM07",
    regularPrice: 6199,
    discountedPrice: 5499,
    stock: 13,
    isBestSeller: true,
    ratingAverage: 4.9,
    reviewCount: 31,
    soldCount: 86,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "Loom & Line" },
    images: ["/hero/bomber-jacket.webp", "/multi_pic_hanger/ezgif-frame-038.jpg"],
    shortDescription:
      "Streamlined zip-front bomber jacket in recycled matte nylon shell with brushed lining.",
    description: buildDescription(
      "Built for wind-prone commutes and cool evenings, this sleek zip bomber pairs a water-resistant recycled nylon exterior with light thermal fill.",
      "Clean welted pockets, interior phone sleeve, and high-recovery rib-knit collar.",
    ),
    tags: ["Curated Rail", "Recycled Nylon", "Outerwear"],
    hasVariants: true,
    variants: [
      { sku: "LL-HR-BM-S", size: "S", color: "Black", stock: 3, isEnabled: true },
      { sku: "LL-HR-BM-M", size: "M", color: "Black", stock: 4, isEnabled: true },
      { sku: "LL-HR-BM-L", size: "L", color: "Black", stock: 4, isEnabled: true },
      { sku: "LL-HR-BM-XL", size: "XL", color: "Black", stock: 2, isEnabled: true },
    ],
  },

  // HoodieColorShowcase Product
  {
    _id: "show-heavyweight-fleece-hoodie",
    name: "Heavyweight Fleece Hoodie",
    slug: "heavyweight-fleece-hoodie",
    sku: "LL-UN-HF01",
    regularPrice: 3699,
    discountedPrice: 3199,
    stock: 28,
    isBestSeller: true,
    isFeatured: true,
    ratingAverage: 4.9,
    reviewCount: 54,
    soldCount: 184,
    categoryId: { name: "Men", slug: "men" },
    brandId: { name: "Loom & Line" },
    images: [
      "/assets/colors/hoodie-oat.png",
      "/assets/colors/hoodie-charcoal.png",
      "/assets/colors/hoodie-navy.png",
      "/assets/colors/hoodie-dusty-pink.png",
      "/hero/fleece-hoodie.webp",
    ],
    shortDescription:
      "480 GSM brushed organic cotton fleece hoodie with structured double-layer hood in four signature shades.",
    description: buildDescription(
      "Knit from dense 480 GSM combed organic cotton with a plush brushed interior, our Signature Fleece Hoodie delivers architectural drape, dropped shoulders, and zero-sag rib cuffs.",
      "Pre-shrunk and garment-washed in Oat, Charcoal, Navy, and Dusty Pink.",
    ),
    tags: ["Signature Fleece", "480 GSM", "Organic Cotton"],
    hasVariants: true,
    variants: [
      { sku: "LL-HF-OAT-S", size: "S", color: "Beige", stock: 2, isEnabled: true },
      { sku: "LL-HF-OAT-M", size: "M", color: "Beige", stock: 3, isEnabled: true },
      { sku: "LL-HF-OAT-L", size: "L", color: "Beige", stock: 2, isEnabled: true },
      { sku: "LL-HF-CHR-M", size: "M", color: "Charcoal", stock: 3, isEnabled: true },
      { sku: "LL-HF-CHR-L", size: "L", color: "Charcoal", stock: 3, isEnabled: true },
      { sku: "LL-HF-NVY-M", size: "M", color: "Navy", stock: 4, isEnabled: true },
      { sku: "LL-HF-NVY-L", size: "L", color: "Navy", stock: 4, isEnabled: true },
      { sku: "LL-HF-PNK-S", size: "S", color: "Pink", stock: 3, isEnabled: true },
      { sku: "LL-HF-PNK-XL", size: "XL", color: "Black", stock: 4, isEnabled: true },
    ],
  },

  // Accessories Product (Lookbook + Accessories Category)
  {
    _id: "show-artisan-leather-canvas-tote",
    name: "Artisan Leather & Canvas Carryall",
    slug: "artisan-leather-canvas-tote",
    sku: "LL-AC-TT01",
    regularPrice: 3899,
    discountedPrice: 3299,
    stock: 15,
    isNewArrival: true,
    isFeatured: true,
    ratingAverage: 4.9,
    reviewCount: 22,
    soldCount: 61,
    categoryId: { name: "Accessories", slug: "accessories" },
    brandId: { name: "Loom & Line" },
    images: ["/hero/cat-accessories.webp"],
    shortDescription:
      "Heavyweight waxed-canvas everyday carryall reinforced with vegetable-tanned bridle leather straps.",
    description: buildDescription(
      "Built to carry laptops, studio notebooks, and weekend layers with ease, combining 18 oz water-resistant cotton canvas with hand-burnished full-grain leather handles.",
      "Includes internal padded sleeve, solid brass key clip, and reinforced double-layer base.",
    ),
    tags: ["Accessories", "Canvas & Leather", "Everyday Carry"],
    hasVariants: true,
    variants: [
      { sku: "LL-AC-TT-TAN", size: "One Size", color: "Tan", stock: 8, isEnabled: true },
      { sku: "LL-AC-TT-CHR", size: "One Size", color: "Charcoal", stock: 7, isEnabled: true },
    ],
  },
  {
    _id: "show-girls-vintage-denim-jacket",
    name: "Girls' Vintage Denim Jacket",
    slug: "girls-vintage-denim-jacket",
    sku: "LL-GR-DJ06",
    regularPrice: 2399,
    discountedPrice: 1899,
    stock: 16,
    isNewArrival: true,
    isBestSeller: true,
    ratingAverage: 4.9,
    reviewCount: 24,
    soldCount: 77,
    categoryId: { name: "Girls", slug: "girls" },
    brandId: { name: "Denim Co" },
    images: RAW_GALLERY_BY_SLUG["girls-vintage-denim-jacket"],
    shortDescription:
      "Enzyme-washed indigo cotton denim jacket tailored with contrast topstitching and soft comfort.",
    description: buildDescription(
      "Cut from breathable mid-weight cotton denim with a subtle stretch finish, this girls' jacket layers effortlessly over floral dresses and knitwear.",
      "Detailed with brushed metal shank buttons, twin chest flap pockets, and reinforced bar-tack seams.",
    ),
    tags: ["Modular Wardrobe", "Girls", "Denim"],
    hasVariants: true,
    variants: [
      { sku: "LL-GR-DJ-4Y", size: "4Y", color: "Indigo", stock: 4, isEnabled: true },
      { sku: "LL-GR-DJ-6Y", size: "6Y", color: "Indigo", stock: 5, isEnabled: true },
      { sku: "LL-GR-DJ-8Y", size: "8Y", color: "Indigo", stock: 4, isEnabled: true },
      { sku: "LL-GR-DJ-10Y", size: "10Y", color: "Indigo", stock: 3, isEnabled: true },
    ],
  },
];

const RESOLVED_SHOWCASE_PRODUCTS = SHOWCASE_PRODUCTS.map((item) => ({
  ...item,
  images: RAW_GALLERY_BY_SLUG[item.slug] ?? item.images,
}));

const OUTFIT_PRODUCTS = OUTFIT_TABS.flatMap((tab) =>
  tab.outfits.map((outfit, idx) => {
    const slug = outfit.slug || outfit.id;
    const price = parsePrice(outfit.price, 2499);
    const categoryName = tab.label;
    const categorySlug = tab.id;
    const defaultSizes = DEFAULT_SIZES_BY_CATEGORY[categoryName] || ["S", "M", "L", "XL"];
    const colorGuess =
      outfit.name.match(
        /\b(Black|Olive|Cream|Sand|Beige|Indigo|Blue|Grey|Mustard|Navy|Ochre|Sage|Rose|Blush|Sunbeam|Oatmeal|Sandstone|Forest)\b/i,
      )?.[1] || "Natural";

    return {
      _id: `outfit-${outfit.id}`,
      outfitId: outfit.id,
      name: outfit.name,
      slug,
      sku: `LL-${tab.id.slice(0, 2).toUpperCase()}-${String(idx + 1).padStart(2, "0")}`,
      regularPrice: Math.round((price * 1.2) / 100) * 100 - 1,
      discountedPrice: price,
      stock: 14,
      isNewArrival: idx % 2 === 1,
      isBestSeller: idx % 2 === 0,
      ratingAverage: 4.8,
      reviewCount: 14 + idx * 3,
      soldCount: 42 + idx * 7,
      categoryId: { name: categoryName, slug: categorySlug },
      brandId: { name: "Loom & Line" },
      images: RAW_GALLERY_BY_SLUG[slug] || [outfit.wearSrc, outfit.frontSrc].filter(Boolean),
      shortDescription: `${outfit.name} from our ${categoryName} modular wardrobe collection — cut for natural drape and effortless pairing.`,
      description: buildDescription(
        `Part of the ${categoryName} Modular Wardrobe series, the ${outfit.name} is tailored from breathable natural-fibre weaves for clean everyday proportion.`,
        "Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.",
      ),
      tags: ["Modular Wardrobe", categoryName, "Studio Tailoring"],
      hasVariants: true,
      variants: defaultSizes.map((size) => ({
        sku: `LL-${outfit.id.toUpperCase()}-${size}`,
        size,
        color: colorGuess,
        stock: 4,
        isEnabled: true,
      })),
    };
  }),
);

const ENRICHED_TRENDING_PRODUCTS = MOCK_TRENDING_PRODUCTS.map((item) => {
  const extra = TRENDING_ENRICHMENTS[item.slug] || {};
  const catName = item.categoryId?.name || "Apparel";
  return {
    ...item,
    sku: extra.sku || item._id.toUpperCase(),
    categoryId: { name: catName, slug: catName.toLowerCase() },
    brandId: { name: extra.brandName || "Loom & Line" },
    shortDescription:
      extra.shortDescription ||
      `${item.name} tailored in breathable natural fibres for effortless everyday rotation.`,
    description:
      extra.description ||
      buildDescription(
        `${item.name} blends relaxed everyday tailoring with soft garment-washed fabrics made to stay in rotation.`,
        "Constructed in small studio batches with reinforced seams.",
      ),
    tags: extra.tags || [catName, "Everyday Essentials"],
    soldCount: extra.soldCount ?? 65,
    hasVariants: true,
    variants: (item.variants || []).map((v) => ({ ...v, isEnabled: true })),
  };
});

// Deduplicate by slug; SHOWCASE_PRODUCTS takes precedence so Hero/Rail items keep rich galleries
const productBySlug = new Map();
const productByAlias = new Map();

for (const item of [
  ...RESOLVED_SHOWCASE_PRODUCTS,
  ...ENRICHED_TRENDING_PRODUCTS,
  ...OUTFIT_PRODUCTS,
]) {
  if (!item?.slug) continue;
  if (!productBySlug.has(item.slug)) {
    productBySlug.set(item.slug, item);
  }
  productByAlias.set(item.slug.toLowerCase(), productBySlug.get(item.slug));
  if (item._id) productByAlias.set(String(item._id).toLowerCase(), productBySlug.get(item.slug));
  if (item.outfitId) {
    productByAlias.set(String(item.outfitId).toLowerCase(), productBySlug.get(item.slug));
  }
}

export const ALL_FALLBACK_PRODUCTS = [...productBySlug.values()];

export const RAW_STUDIO_PRODUCTS = Object.keys(RAW_GALLERY_BY_SLUG)
  .map((slug) => productBySlug.get(slug))
  .filter(Boolean);

const NEW_ARRIVAL_SLUGS = [
  "atelier-long-coat",
  "tailored-wool-overcoat",
  "structured-blazer",
  "oatmeal-linen-shirt",
  "warm-sand-knit",
  "slate-blue-knit",
  "girls-vintage-denim-jacket",
  "ochre-parka-jacket",
  "sunbeam-longline-coat",
  "forest-bomber-jacket",
  "bone-cotton-overshirt",
  "artisan-leather-canvas-tote",
];

export const NEW_ARRIVAL_FALLBACK_PRODUCTS = NEW_ARRIVAL_SLUGS.map((slug) =>
  productBySlug.get(slug),
).filter(Boolean);

export function findFallbackProductBySlug(identifier) {
  const key = String(identifier ?? "")
    .trim()
    .toLowerCase();
  if (!key) return null;

  const product = productByAlias.get(key);
  if (!product) return null;

  const catName = String(product.categoryId?.name || "").toLowerCase();
  const sameCategory = ALL_FALLBACK_PRODUCTS.filter(
    (candidate) =>
      candidate.slug !== product.slug &&
      String(candidate.categoryId?.name || "").toLowerCase() === catName,
  );
  const others = ALL_FALLBACK_PRODUCTS.filter(
    (candidate) =>
      candidate.slug !== product.slug &&
      String(candidate.categoryId?.name || "").toLowerCase() !== catName,
  );

  return {
    ...product,
    related: [...sameCategory, ...others].slice(0, 4),
  };
}

function effectivePrice(product) {
  const disc = Number(product.discountedPrice ?? 0);
  return disc > 0 ? disc : Number(product.regularPrice ?? 0);
}

export function filterFallbackProducts({
  category,
  search,
  sort = "latest",
  discounted,
  minPrice,
  maxPrice,
  size,
  color,
  availability,
  page = 1,
  limit = 12,
} = {}) {
  let list = [...ALL_FALLBACK_PRODUCTS];

  if (category) {
    const catKey = String(category).trim().toLowerCase();
    list = list.filter((item) => {
      const cat = String(item.categoryId?.slug || item.categoryId?.name || "").toLowerCase();
      const text = `${item.name} ${(item.tags || []).join(" ")}`.toLowerCase();
      if (catKey === "kids") {
        return cat === "kids" || cat === "boys" || cat === "girls";
      }
      if (catKey === "shirts") return /shirt|overshirt|oxford|chambray/.test(text);
      if (catKey === "jackets") return /jacket|bomber|blazer|coat|gilet|overcoat/.test(text);
      if (catKey === "sweaters") return /knit|sweater|pullover/.test(text);
      if (catKey === "hoodies") return /hoodie|sweatshirt|fleece/.test(text);
      return cat.includes(catKey) || text.includes(catKey);
    });
  }

  if (search) {
    const q = String(search).trim().toLowerCase();
    list = list.filter((item) => {
      const text = [
        item.name,
        item.shortDescription,
        item.categoryId?.name,
        ...(item.tags || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return text.includes(q);
    });
  }

  if (discounted === "true" || discounted === true) {
    list = list.filter(
      (item) => Number(item.discountedPrice ?? 0) > 0 && item.discountedPrice < item.regularPrice,
    );
  }

  if (minPrice !== undefined && minPrice !== "" && Number.isFinite(Number(minPrice))) {
    list = list.filter((item) => effectivePrice(item) >= Number(minPrice));
  }

  if (maxPrice !== undefined && maxPrice !== "" && Number.isFinite(Number(maxPrice))) {
    list = list.filter((item) => effectivePrice(item) <= Number(maxPrice));
  }

  if (size) {
    const requestedSizes = String(size)
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (requestedSizes.length) {
      list = list.filter((item) =>
        (item.variants || []).some((v) =>
          requestedSizes.includes(String(v.size || "").toLowerCase()),
        ),
      );
    }
  }

  if (color) {
    const requestedColors = String(color)
      .split(",")
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    if (requestedColors.length) {
      list = list.filter((item) =>
        (item.variants || []).some((v) =>
          requestedColors.some((rc) => String(v.color || "").toLowerCase().includes(rc)),
        ),
      );
    }
  }

  if (availability === "in-stock") {
    list = list.filter((item) => Number(item.stock ?? 0) > 0);
  }

  if (sort === "price_asc") {
    list.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  } else if (sort === "price_desc") {
    list.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  } else if (sort === "popular") {
    list.sort((a, b) => Number(b.soldCount ?? 0) - Number(a.soldCount ?? 0));
  } else if (sort === "rating") {
    list.sort((a, b) => Number(b.ratingAverage ?? 0) - Number(a.ratingAverage ?? 0));
  }

  const total = list.length;
  const safeLimit = Math.max(1, Number(limit) || 12);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * safeLimit;

  return {
    items: list.slice(start, start + safeLimit),
    total,
    page: safePage,
    totalPages,
  };
}
