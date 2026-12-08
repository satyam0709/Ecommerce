"use client";

import Image from "next/image";
import Link from "next/link";
import { HeroSlider } from "@/components/home/HeroSlider";
import ScrollStory from "@/components/home/ScrollStory";
import { resolveImage } from "@/components/product/ProductCard";
import { money } from "@/lib/format";
import { useSiteSettings } from "@/lib/site-settings";

/* ─── Static lookbook & fallback product data ─────────────────────── */

const SCENE_PRODUCTS = {
  men: [
    {
      name: "Classic Oxford Weave",
      color: "Indigo Melange",
      price: "₹2,499",
      image: "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp",
      href: "/shop?category=men",
    },
    {
      name: "Double Cloth Utility",
      color: "Army Olive",
      price: "₹2,899",
      image: "/images/products/men/corridor-nyc-designer-Army-Double-Cloth-Short-Sleeve-Shirt.webp",
      href: "/shop?category=shirts",
    },
    {
      name: "Merino Knit Pullover",
      color: "Charcoal Heather",
      price: "₹3,499",
      image: "/images/products/men/2-8.jpg",
      href: "/shop?category=men",
    },
  ],
  women: [
    {
      name: "Textured Ribbed Knit",
      color: "Warm Sand",
      price: "₹2,699",
      image: "/images/products/women/pexels-izafi-18600910.jpg",
      href: "/shop?category=women",
    },
    {
      name: "Structured Trench",
      color: "Oatmeal",
      price: "₹4,299",
      image: "/images/products/women/pexels-arina-dmitrieva-66352626-14440412.jpg",
      href: "/shop?category=women",
    },
    {
      name: "Enzyme Wash Chambray",
      color: "Sky Indigo",
      price: "₹2,399",
      image: "/images/products/women/pexels-mart-production-9558711.jpg",
      href: "/shop?category=women",
    },
  ],
  kids: [
    {
      name: "Cotton Crew Tee",
      color: "Pure White",
      price: "₹999",
      image: "/images/products/kid/group-kids.jpg",
      href: "/shop?category=kids",
    },
    {
      name: "Fleece Everyday Hoodie",
      color: "Bone White",
      price: "₹1,699",
      image: "/images/products/kids.png",
      href: "/shop?category=kids",
    },
    {
      name: "Insulated Bomber",
      color: "Deep Forest",
      price: "₹2,899",
      image: "/images/products/kid/kids-hero.jpg",
      href: "/shop?category=kids",
    },
  ],
  girls: [
    {
      name: "Pleated Everyday Frock",
      color: "Warm Cream",
      price: "₹1,499",
      image: "/images/products/girl/OIP.webp",
      href: "/shop?category=girls",
    },
    {
      name: "Soft Knit Cardigan",
      color: "Oatmeal",
      price: "₹1,899",
      image: "/images/products/girl/group-kid.jpg",
      href: "/shop?category=girls",
    },
    {
      name: "Organic Cotton Tee",
      color: "Sage Olive",
      price: "₹999",
      image: "/images/products/girl/OIP.webp",
      href: "/shop?category=girls",
    },
  ],
};

/* Scroll-story group scenes. Defined once at module level so the array is stable. */
const STORY_CHARACTERS = [
  {
    id: "men",
    label: "Men",
    bg: "#E8EBE2",
    src: "/images/products/men/men-group.jpg",
    imageClass: "object-top",
    eyebrow: "Curated Runway · 02",
    title: "MEN",
    href: "/shop?category=men",
    muted: "text-charcoal/70",
    accent: "text-accent",
  },
  {
    id: "women",
    label: "Women",
    bg: "#EFE4D8",
    src: "/images/products/women/women-group.jpg",
    imageClass: "object-bottom",
    eyebrow: "Curated Runway · 03",
    title: "WOMEN",
    href: "/shop?category=women",
    muted: "text-tan/70",
    accent: "text-tan",
  },
  {
    id: "kids",
    label: "Kids",
    bg: "#D8CBB8",
    src: "/images/products/kid/group-kids.jpg",
    imageClass: "object-top",
    eyebrow: "Curated Runway · 04",
    title: "KIDS",
    href: "/shop?category=kids",
    muted: "text-tan/70",
    accent: "text-tan",
  },
  {
    id: "girls",
    label: "Girls",
    bg: "#EFE8DC",
    src: "/images/products/girl/group-kid.jpg",
    imageClass: "object-top",
    eyebrow: "Curated Runway · 05",
    title: "GIRLS",
    href: "/shop?category=girls",
    muted: "text-charcoal/70",
    accent: "text-accent",
  },
];

/* One scroll-story scene (group lookbook photo + products).
   ScrollStory sets data-active="1" on the scene while it is the current one,
   and the CSS below uses that to play the entrance pop and the card stagger. */
function StoryScene({ c, liveProducts, currency = "INR" }) {
  const fallbackList = SCENE_PRODUCTS[c.id] ?? [];
  const seenImages = new Set();
  const dbProducts =
    Array.isArray(liveProducts) && liveProducts.length > 0
      ? liveProducts.slice(0, 3).map((p, idx) => {
          const primaryImg = resolveImage(p.images?.[0]);
          const fallbackImg =
            fallbackList[idx]?.image ??
            fallbackList[0]?.image ??
            "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp";
          const chosenImage =
            primaryImg && !seenImages.has(primaryImg) ? primaryImg : fallbackImg;
          seenImages.add(chosenImage);
          const effectivePrice =
            Number(p.discountedPrice ?? 0) > 0
              ? Number(p.discountedPrice)
              : Number(p.regularPrice ?? p.price ?? 0);
          return {
            name: p.name,
            color: p.tags?.[0] || p.sku || c.label,
            price: money(effectivePrice, currency),
            image: chosenImage,
            href: p.slug ? `/product/${p.slug}` : c.href,
          };
        })
      : null;
  const products = dbProducts ?? fallbackList;

  return (
    <div className="flex h-full w-full items-center justify-center px-4 py-4 sm:px-8 sm:py-6">
      <div
        className="relative flex w-full max-w-[1140px] overflow-hidden rounded-[32px] border border-black/10 shadow-2xl sm:rounded-[40px]"
        style={{ height: "min(78svh,660px)", maxHeight: "100%", backgroundColor: c.bg }}
      >
        <div className="grid w-full grid-cols-1 items-center gap-4 p-5 sm:gap-6 sm:p-10 lg:grid-cols-2 lg:gap-10">
          {/* Left: group lookbook image */}
          <div className="relative flex flex-col items-center justify-end">
            <div className="wave-target relative flex h-[22svh] max-h-[190px] w-full max-w-[440px] items-center justify-center overflow-hidden rounded-3xl border border-black/10 bg-white/40 shadow-2xl sm:h-[30svh] sm:max-h-[300px] lg:h-[38svh] lg:max-h-[410px]">
              <Image
                src={c.src}
                alt={`${c.label} collection lookbook`}
                fill
                sizes="(min-width: 1024px) 440px, 90vw"
                className={`object-cover transition-transform duration-700 ${c.imageClass || "object-center"}`}
              />
            </div>
            <div className="stagger mt-3 text-center sm:mt-4" style={{ "--d": "0.25s" }}>
              <span className={`text-[10px] font-bold uppercase tracking-[0.2em] sm:text-[11px] ${c.muted}`}>
                {c.eyebrow}
              </span>
              <h2 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-7xl">
                {c.title}
              </h2>
            </div>
          </div>

          {/* Right: products */}
          <div>
            <div className="mb-3 flex items-center justify-between sm:mb-4">
              <span className={`text-[11px] font-bold uppercase tracking-[0.15em] sm:text-xs ${c.muted}`}>
                Signature Pieces
              </span>
              <Link href={c.href} className={`text-xs font-semibold hover:underline ${c.accent}`}>
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {products.map((prod, i) => (
                <Link
                  key={prod.name}
                  href={prod.href}
                  className="stagger group flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white/80 shadow-sm backdrop-blur-xs hover:shadow-lg"
                  style={{ "--d": `${0.35 + i * 0.12}s` }}
                >
                  <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-page">
                    {/* Product images may use extensionless paths or backend uploads */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={prod.image}
                      alt={prod.name}
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute top-2 left-2 flex size-5 items-center justify-center rounded-full bg-white/90 text-[10px] font-bold text-ink shadow-xs">
                      {i + 1}
                    </span>
                  </div>
                  <div className="p-2 sm:p-2.5">
                    <p className={`text-[9px] font-semibold uppercase tracking-wide ${c.accent}`}>
                      {prod.color}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] font-semibold leading-tight text-ink">
                      {prod.name}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-ink sm:text-[12px]">
                      {prod.price}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Component ───────────────────────────────────────────────────── */

export function Hero({
  hasSale = true,
  maxDiscountPercent = 30,
  storyProducts = {},
} = {}) {
  const site = useSiteSettings();

  const heroLayer = (
    <HeroSlider embedded hasSale={hasSale} maxDiscountPercent={maxDiscountPercent} />
  );

  /* Text that appears on top of the video once it fills the screen */
  const introOverlay = (
    <>
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30" />
      <div className="absolute inset-x-0 bottom-16 flex flex-col items-center px-6 text-center text-white">
        <span className="rounded-full bg-white/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.25em] backdrop-blur-md">
          Runway Story · Scene 01
        </span>
        <h2 className="mt-3 text-4xl font-semibold tracking-tight drop-shadow-md sm:text-5xl lg:text-6xl">
          Wear it your way.
        </h2>
        <p className="mt-2 max-w-md text-sm text-white/80 sm:text-base">
          Natural movement, sculpted comfort, and considered textures for everyday rhythm.
        </p>
        <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.18em] text-white/60">
          Scroll to meet the collection ↓
        </p>
      </div>
    </>
  );

  return (
    <div className="relative border-b border-line bg-page text-ink">
      <style>{`
        @keyframes waveHop {
          0%{transform:scale(1,1) rotate(0) translateY(0)}
          15%{transform:scale(1.03,.96) rotate(-5deg) translateY(4px)}
          30%{transform:scale(.97,1.04) rotate(14deg) translateY(-16px)}
          50%{transform:scale(1.04,.96) rotate(-10deg) translateY(-8px)}
          70%{transform:scale(.98,1.02) rotate(10deg) translateY(-4px)}
          85%{transform:scale(1.01,.99) rotate(-3deg) translateY(2px)}
          100%{transform:scale(1,1) rotate(0) translateY(0)}
        }

        /* Scroll-story scenes: ScrollStory sets data-active="1" on the current scene */
        .wave-target { transform-origin:50% 90%; }
        [data-active="1"] .wave-target { animation: waveHop 1.3s cubic-bezier(.34,1.56,.64,1) .15s both; }
        .stagger { opacity:0; transform:translateY(28px); transition:opacity .3s ease, transform .3s ease; }
        [data-active="1"] .stagger { opacity:1; transform:none; transition:opacity .5s ease var(--d,0s), transform .5s ease var(--d,0s); }
      `}</style>

      {/* Pinned scroll sequence: redesigned HeroSlider -> video grows -> Men -> Women -> Kids -> Girls pop in */}
      <ScrollStory
        hero={heroLayer}
        introVideo="/Walking_video.mp4"
        introOverlay={introOverlay}
        characters={STORY_CHARACTERS}
        renderScene={(c) => (
          <StoryScene
            c={c}
            liveProducts={storyProducts?.[c.id]}
            currency={site.currency}
          />
        )}
      />
    </div>
  );
}
