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
    "name": "Sandstone Fleece Hoodie",
    "slug": "sandstone-fleece-hoodie",
    "sku": "LL-ME-02",
    "price": 3799,
    "discounted": 3199,
    "category": "Men",
    "brand": "Loom & Line",
    "images": [
      "/raw/men/Beige_hoodie_wear.png",
      "/raw/men/Beige_hoodie_front.png",
      "/raw/men/Beige_hoodie_back.png"
    ],
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "color": "Sandstone",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Modular Wardrobe",
      "Men",
      "Studio Tailoring"
    ],
    "shortDescription": "Sandstone Fleece Hoodie from our Men modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Men Modular Wardrobe series, the Sandstone Fleece Hoodie is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Oatmeal Linen Shirt",
    "slug": "oatmeal-linen-shirt",
    "sku": "LL-ME-01",
    "price": 2999,
    "discounted": 2499,
    "category": "Men",
    "brand": "Loom & Line",
    "images": [
      "/raw/men/Beigeshirt_wear.png",
      "/raw/men/Beigeshirt_front.png",
      "/raw/men/Beigeshirt_back.png"
    ],
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "color": "Oatmeal",
    "isFeatured": false,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Modular Wardrobe",
      "Men",
      "Studio Tailoring"
    ],
    "shortDescription": "Oatmeal Linen Shirt from our Men modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Men Modular Wardrobe series, the Oatmeal Linen Shirt is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Signature Black Bomber",
    "slug": "signature-black-bomber",
    "sku": "LL-MN-BB02",
    "price": 5999,
    "discounted": 4999,
    "category": "Men",
    "brand": "Loom & Line",
    "images": [
      "/raw/men/black_jacket_wear.png",
      "/raw/men/black_jacket_front.png",
      "/raw/men/black_jacket_back.png"
    ],
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "color": "Black",
    "isFeatured": true,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Hero Edit",
      "Bomber",
      "Signature"
    ],
    "shortDescription": "Streamlined matte-black bomber jacket with weather-resistant shell and structured rib trims.",
    "description": "<p>Our Signature Black Bomber refines the classic flight silhouette with a clean minimalist front, smooth two-way metal zip, and a subtly cropped waist that layers cleanly over tees and knitwear.</p><p>Water-repellent recycled matte shell lined with quilted breathable satin.</p>"
  },
  {
    "name": "Olive Utility Jacket",
    "slug": "olive-utility-jacket",
    "sku": "LL-MN-OU01",
    "price": 5499,
    "discounted": 4499,
    "category": "Men",
    "brand": "Loom & Line",
    "images": [
      "/raw/men/olive_jacket_wear.png",
      "/raw/men/olive_jacket_front.png",
      "/raw/men/olive_jacket_back.png"
    ],
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "color": "Olive",
    "isFeatured": true,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Hero Edit",
      "Outerwear",
      "Cotton Twill"
    ],
    "shortDescription": "Structured olive cotton-twill utility jacket engineered for transitional weather and daily movement.",
    "description": "<p>Cut from heavyweight garment-dyed organic cotton twill, the Olive Utility Jacket balances rugged field-jacket utility with refined tailored lines.</p><p>Features concealed storm placket, four gusseted utility pockets, adjustable button cuffs, and breathable cotton poplin lining.</p>"
  },
  {
    "name": "Tailored Wool Overcoat",
    "slug": "tailored-wool-overcoat",
    "sku": "LL-ME-05",
    "price": 9599,
    "discounted": 7999,
    "category": "Men",
    "brand": "Loom & Line",
    "images": [
      "/raw/men/Overcoat_wear.png",
      "/raw/men/Overcoat_front.png",
      "/raw/men/Overcoat_back.png"
    ],
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "color": "Natural",
    "isFeatured": false,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Modular Wardrobe",
      "Men",
      "Studio Tailoring"
    ],
    "shortDescription": "Tailored Wool Overcoat from our Men modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Men Modular Wardrobe series, the Tailored Wool Overcoat is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Slate Blue Knit",
    "slug": "slate-blue-knit",
    "sku": "LL-ME-06",
    "price": 4199,
    "discounted": 3499,
    "category": "Men",
    "brand": "Loom & Line",
    "images": [
      "/raw/men/sweater_blue_wear.png",
      "/raw/men/sweater_blue_front.png",
      "/raw/men/sweater_blue_back.png"
    ],
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "color": "Blue",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Modular Wardrobe",
      "Men",
      "Studio Tailoring"
    ],
    "shortDescription": "Slate Blue Knit from our Men modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Men Modular Wardrobe series, the Slate Blue Knit is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Sculpted Studio Shirt",
    "slug": "sculpted-studio-shirt",
    "sku": "LL-WO-01",
    "price": 2999,
    "discounted": 2499,
    "category": "Women",
    "brand": "Loom & Line",
    "images": [
      "/raw/women/back_ghost_women_wear.png",
      "/raw/women/back_ghost_women_front.png",
      "/raw/women/back_ghost_women_back.png"
    ],
    "sizes": [
      "XS",
      "S",
      "M",
      "L"
    ],
    "color": "Natural",
    "isFeatured": false,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Modular Wardrobe",
      "Women",
      "Studio Tailoring"
    ],
    "shortDescription": "Sculpted Studio Shirt from our Women modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Women Modular Wardrobe series, the Sculpted Studio Shirt is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Warm Sand Knit",
    "slug": "warm-sand-knit",
    "sku": "LL-WO-02",
    "price": 3199,
    "discounted": 2699,
    "category": "Women",
    "brand": "Loom & Line",
    "images": [
      "/raw/women/beige_swet_wear.png",
      "/raw/women/beige_swet_front.png",
      "/raw/women/beigt_swet_back.png"
    ],
    "sizes": [
      "XS",
      "S",
      "M",
      "L"
    ],
    "color": "Sand",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Modular Wardrobe",
      "Women",
      "Studio Tailoring"
    ],
    "shortDescription": "Warm Sand Knit from our Women modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Women Modular Wardrobe series, the Warm Sand Knit is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Structured Blazer",
    "slug": "structured-blazer",
    "sku": "LL-WM-BZ04",
    "price": 5299,
    "discounted": 4299,
    "category": "Women",
    "brand": "Loom & Line",
    "images": [
      "/raw/women/Blazer_wear.png",
      "/raw/women/Blazer_front.png",
      "/raw/women/Blazer_back.png"
    ],
    "sizes": [
      "XS",
      "S",
      "M",
      "L"
    ],
    "color": "Charcoal",
    "isFeatured": true,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Hero Edit",
      "Tailoring",
      "Women"
    ],
    "shortDescription": "Tailored single-breasted blazer with soft shoulder architecture and breathable studio drape.",
    "description": "<p>Cut for sharp proportion without stiffness, the Structured Blazer transitions effortlessly from studio workdays to evening outings.</p><p>Woven in a crease-resistant wool-cotton blend with clean notch lapels and internal welt pocket.</p>"
  },
  {
    "name": "Atelier Long Coat",
    "slug": "atelier-long-coat",
    "sku": "OUTFIT-WOMEN-LONG-COAT",
    "price": 6599,
    "discounted": 5499,
    "category": "Women",
    "brand": "Loom & Line",
    "images": [
      "/raw/women/coat_wear_women.png",
      "/raw/women/Coat_front_women.png",
      "/raw/women/coat_back_women.png"
    ],
    "sizes": [
      "XS",
      "S",
      "M",
      "L"
    ],
    "color": "Natural",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Women",
      "Everyday Essentials"
    ],
    "shortDescription": "Atelier Long Coat tailored in breathable natural fibres for effortless everyday rotation.",
    "description": "<p>Atelier Long Coat blends relaxed everyday tailoring with soft garment-washed fabrics made to stay in rotation.</p><p>Constructed in small studio batches with reinforced seams.</p>"
  },
  {
    "name": "Relaxed Crew Tee",
    "slug": "relaxed-crew-tee",
    "sku": "LL-WO-05",
    "price": 1799,
    "discounted": 1499,
    "category": "Women",
    "brand": "Loom & Line",
    "images": [
      "/raw/women/Half_tshirt_wear.png",
      "/raw/women/Half_tshirt_front.png",
      "/raw/women/Half_thsirt_back.png"
    ],
    "sizes": [
      "XS",
      "S",
      "M",
      "L"
    ],
    "color": "Natural",
    "isFeatured": false,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Modular Wardrobe",
      "Women",
      "Studio Tailoring"
    ],
    "shortDescription": "Relaxed Crew Tee from our Women modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Women Modular Wardrobe series, the Relaxed Crew Tee is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Crisp Poplin Shirt",
    "slug": "crisp-poplin-shirt",
    "sku": "LL-WO-06",
    "price": 2799,
    "discounted": 2299,
    "category": "Women",
    "brand": "Loom & Line",
    "images": [
      "/raw/women/shirt_wear.png",
      "/raw/women/Shirt_front.png",
      "/raw/women/Shirt_back.png"
    ],
    "sizes": [
      "XS",
      "S",
      "M",
      "L"
    ],
    "color": "Natural",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Modular Wardrobe",
      "Women",
      "Studio Tailoring"
    ],
    "shortDescription": "Crisp Poplin Shirt from our Women modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Women Modular Wardrobe series, the Crisp Poplin Shirt is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Indigo Denim Jacket",
    "slug": "indigo-denim-jacket",
    "sku": "LL-BY-DJ05",
    "price": 2399,
    "discounted": 1899,
    "category": "Boys",
    "brand": "Denim Co",
    "images": [
      "/raw/boy/Denim_jacket_wear.png",
      "/raw/boy/Denim_jacket_front.png",
      "/raw/boy/Denim_jacket_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Indigo",
    "isFeatured": true,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Hero Edit",
      "Denim",
      "Boys"
    ],
    "shortDescription": "Classic indigo washed denim jacket built with stretch comfort and antique brass hardware.",
    "description": "<p>A timeless layering staple for active days, washed for immediate softness while keeping crisp seam structure and twin flap chest pockets.</p><p>Crafted in mid-weight cotton stretch denim for unrestricted movement.</p>"
  },
  {
    "name": "Forest Bomber Jacket",
    "slug": "forest-bomber-jacket",
    "sku": "OUTFIT-BOYS-GREEN-BOMBER",
    "price": 2399,
    "discounted": 1999,
    "category": "Boys",
    "brand": "Loom & Line",
    "images": [
      "/raw/boy/Green_bomber_jacket_wear.png",
      "/raw/boy/Green_bomber_jacket_front.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Forest",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Boys",
      "Everyday Essentials"
    ],
    "shortDescription": "Forest Bomber Jacket tailored in breathable natural fibres for effortless everyday rotation.",
    "description": "<p>Forest Bomber Jacket blends relaxed everyday tailoring with soft garment-washed fabrics made to stay in rotation.</p><p>Constructed in small studio batches with reinforced seams.</p>"
  },
  {
    "name": "Heather Grey Hoodie",
    "slug": "heather-grey-hoodie",
    "sku": "LL-BO-03",
    "price": 1799,
    "discounted": 1499,
    "category": "Boys",
    "brand": "Loom & Line",
    "images": [
      "/raw/boy/grey_hoodie_wear.png",
      "/raw/boy/grey_hoodie_front.png",
      "/raw/boy/grey_hoodie_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Grey",
    "isFeatured": false,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Modular Wardrobe",
      "Boys",
      "Studio Tailoring"
    ],
    "shortDescription": "Heather Grey Hoodie from our Boys modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Boys Modular Wardrobe series, the Heather Grey Hoodie is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Mustard Fleece Pullover",
    "slug": "mustard-fleece-pullover",
    "sku": "LL-BO-04",
    "price": 1899,
    "discounted": 1599,
    "category": "Boys",
    "brand": "Loom & Line",
    "images": [
      "/raw/boy/mustard_wear.png",
      "/raw/boy/mustard_front.png",
      "/raw/boy/mustard_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Mustard",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Modular Wardrobe",
      "Boys",
      "Studio Tailoring"
    ],
    "shortDescription": "Mustard Fleece Pullover from our Boys modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Boys Modular Wardrobe series, the Mustard Fleece Pullover is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Navy Crew Sweatshirt",
    "slug": "navy-crew-sweatshirt",
    "sku": "LL-BO-05",
    "price": 1699,
    "discounted": 1399,
    "category": "Boys",
    "brand": "Loom & Line",
    "images": [
      "/raw/boy/navy_sweatshirt_wear.png",
      "/raw/boy/navy_sweatshirt_front.png",
      "/raw/boy/navy_sweatshirt_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Navy",
    "isFeatured": false,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Modular Wardrobe",
      "Boys",
      "Studio Tailoring"
    ],
    "shortDescription": "Navy Crew Sweatshirt from our Boys modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Boys Modular Wardrobe series, the Navy Crew Sweatshirt is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Ochre Parka Jacket",
    "slug": "ochre-parka-jacket",
    "sku": "LL-BO-06",
    "price": 2599,
    "discounted": 2199,
    "category": "Boys",
    "brand": "Loom & Line",
    "images": [
      "/raw/boy/yellow_jacket_wear.png",
      "/raw/boy/yellow_jacket_front.png",
      "/raw/boy/yellow_jacket_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Ochre",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Modular Wardrobe",
      "Boys",
      "Studio Tailoring"
    ],
    "shortDescription": "Ochre Parka Jacket from our Boys modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Boys Modular Wardrobe series, the Ochre Parka Jacket is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Cream Bomber Jacket",
    "slug": "cream-bomber-jacket",
    "sku": "LL-GR-CB03",
    "price": 2499,
    "discounted": 1999,
    "category": "Girls",
    "brand": "Modella",
    "images": [
      "/raw/girl/Cream_bomber_jacket_wear.png",
      "/raw/girl/Cream_bomber_jacket_front.png",
      "/raw/girl/Cream_bomber_jacket_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Cream",
    "isFeatured": true,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Hero Edit",
      "Girls",
      "Outerwear"
    ],
    "shortDescription": "Soft cream padded bomber crafted for lightweight warmth, easy movement, and crisp everyday style.",
    "description": "<p>Designed in warm ivory cream with tonal ribbed collar and cuffs, this cozy girls' bomber layers effortlessly over dresses, sweaters, and tees.</p><p>Soft brushed cotton inner lining and durable snag-free zip closure.</p>"
  },
  {
    "name": "Sage Quilted Gilet",
    "slug": "sage-quilted-gilet",
    "sku": "LL-GI-02",
    "price": 1999,
    "discounted": 1699,
    "category": "Girls",
    "brand": "Loom & Line",
    "images": [
      "/raw/girl/green_halfjacket_wear.png",
      "/raw/girl/green_halfjacket_front.png",
      "/raw/girl/green_halfjacket_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Sage",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Modular Wardrobe",
      "Girls",
      "Studio Tailoring"
    ],
    "shortDescription": "Sage Quilted Gilet from our Girls modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Girls Modular Wardrobe series, the Sage Quilted Gilet is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Rose Fleece Hoodie",
    "slug": "rose-fleece-hoodie",
    "sku": "LL-GI-03",
    "price": 1799,
    "discounted": 1499,
    "category": "Girls",
    "brand": "Loom & Line",
    "images": [
      "/raw/girl/pink_hoodie_wear.png",
      "/raw/girl/pink_hoodie_front.png",
      "/raw/girl/pink_hoodie_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Rose",
    "isFeatured": false,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Modular Wardrobe",
      "Girls",
      "Studio Tailoring"
    ],
    "shortDescription": "Rose Fleece Hoodie from our Girls modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Girls Modular Wardrobe series, the Rose Fleece Hoodie is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Blush Ribbed Sweater",
    "slug": "blush-ribbed-sweater",
    "sku": "LL-GI-04",
    "price": 1899,
    "discounted": 1599,
    "category": "Girls",
    "brand": "Loom & Line",
    "images": [
      "/raw/girl/Pink_swet_wear.png",
      "/raw/girl/Pink_swet_front.png",
      "/raw/girl/Pink_swet_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Blush",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": false,
    "tags": [
      "Modular Wardrobe",
      "Girls",
      "Studio Tailoring"
    ],
    "shortDescription": "Blush Ribbed Sweater from our Girls modular wardrobe collection — cut for natural drape and effortless pairing.",
    "description": "<p>Part of the Girls Modular Wardrobe series, the Blush Ribbed Sweater is tailored from breathable natural-fibre weaves for clean everyday proportion.</p><p>Designed to layer smoothly across the season with reinforced seams and durable tonal finishing.</p>"
  },
  {
    "name": "Sunbeam Longline Coat",
    "slug": "sunbeam-longline-coat",
    "sku": "OUTFIT-GIRLS-YELLOW-LONGJACKET",
    "price": 2799,
    "discounted": 2299,
    "category": "Girls",
    "brand": "Loom & Line",
    "images": [
      "/raw/girl/yellow_longjacket_wear.png",
      "/raw/girl/yellow_longjacket_front.png",
      "/raw/girl/yellow_longjacket_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Sunbeam",
    "isFeatured": false,
    "isNewArrival": false,
    "isBestSeller": true,
    "tags": [
      "Girls",
      "Everyday Essentials"
    ],
    "shortDescription": "Sunbeam Longline Coat tailored in breathable natural fibres for effortless everyday rotation.",
    "description": "<p>Sunbeam Longline Coat blends relaxed everyday tailoring with soft garment-washed fabrics made to stay in rotation.</p><p>Constructed in small studio batches with reinforced seams.</p>"
  },
  {
    "name": "Girls' Vintage Denim Jacket",
    "slug": "girls-vintage-denim-jacket",
    "sku": "LL-GR-DJ06",
    "price": 2399,
    "discounted": 1899,
    "category": "Girls",
    "brand": "Denim Co",
    "images": [
      "/raw/girl/Denim_jacket_front.png",
      "/raw/girl/Denim_jacket_back.png"
    ],
    "sizes": [
      "4Y",
      "6Y",
      "8Y",
      "10Y"
    ],
    "color": "Indigo",
    "isFeatured": false,
    "isNewArrival": true,
    "isBestSeller": true,
    "tags": [
      "Modular Wardrobe",
      "Girls",
      "Denim"
    ],
    "shortDescription": "Enzyme-washed indigo cotton denim jacket tailored with contrast topstitching and soft comfort.",
    "description": "<p>Cut from breathable mid-weight cotton denim with a subtle stretch finish, this girls' jacket layers effortlessly over floral dresses and knitwear.</p><p>Detailed with brushed metal shank buttons, twin chest flap pockets, and reinforced bar-tack seams.</p>"
  }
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
    const slug = item.slug || slugify(item.name);
    const categoryId = categoryIds.get(item.category);
    const parentName = Object.entries(CATEGORY_TREE).find(([, children]) =>
      children.includes(item.category),
    )?.[0];
    const subcategoryId = parentName ? categoryIds.get(parentName) : categoryId;
    const sizeList = item.sizes?.length ? item.sizes : ["S", "M", "L", "XL"];
    const color = item.color || "Natural";
    const variants = sizeList.map((size) => ({
      size,
      color,
      sku: `${item.sku}-${size}`,
      stock: 10 + ((size.charCodeAt(0) + color.length + index) % 15),
      price: item.discounted,
      images: [],
      isEnabled: true,
    }));
    await Product.updateOne(
      { slug },
      {
        $set: {
          name: item.name,
          categoryId,
          subcategoryId,
          brandId: brandIds.get(item.brand),
          regularPrice: item.price,
          discountedPrice: item.discounted,
          images: item.images ?? [],
          shortDescription: item.shortDescription ?? `${item.name} — premium quality clothing.`,
          description:
            item.description ??
            `<p>${item.name} is crafted from breathable fabric for all-day comfort. A versatile addition to your wardrobe.</p>`,
          tags: item.tags?.length ? item.tags : ["featured", "new", "clothing"],
          isFeatured: Boolean(item.isFeatured),
          isNewArrival: Boolean(item.isNewArrival),
          isBestSeller: Boolean(item.isBestSeller),
          isActive: true,
          status: "published",
          variants,
          stock: variants.reduce((sum, variant) => sum + variant.stock, 0),
        },
        $setOnInsert: {
          slug,
          sku: item.sku,
          hasVariants: true,
          hsnCode: "6109",
          lowStockThreshold: 5,
        },
      },
      { upsert: true },
    );
  }
  const activeSlugs = PRODUCTS.map((item) => item.slug || slugify(item.name));
  await Product.updateMany(
    { slug: { $nin: activeSlugs }, isActive: true },
    { $set: { isActive: false } },
  );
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
