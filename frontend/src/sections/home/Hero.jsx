"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, Copy, ChevronDown, Star } from "lucide-react";
import { useEffect, useState } from "react";
import ScrollStory from "@/components/home/ScrollStory";
import { money } from "@/lib/format";
import { useSiteSettings } from "@/lib/site-settings";

/* ─── Static data ─────────────────────────────────────────────────── */

const STORY_CATEGORIES = [
  {
    id: "women",
    name: "Women",
    image: "/images/products/women/pexels-arina-dmitrieva-66352626-14440412.jpg",
    href: "/shop?category=women",
  },
  {
    id: "men",
    name: "Men",
    image: "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp",
    href: "/shop?category=men",
  },
  {
    id: "hoodies",
    name: "Hoodies",
    image: "/images/products/men/white-hoodie-mockup-on-a-hanger-photo.jpg",
    href: "/shop?category=hoodies",
    tag: "Hot",
  },
  {
    id: "shirts",
    name: "Overshirts",
    image: "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp",
    href: "/shop?category=shirts",
  },
  {
    id: "utility",
    name: "Utility",
    image: "/images/products/men/corridor-nyc-designer-Army-Double-Cloth-Short-Sleeve-Shirt.webp",
    href: "/shop?category=utility",
  },
  {
    id: "sweaters",
    name: "Sweaters",
    image: "/images/products/men/2-8.jpg",
    href: "/shop?category=sweaters",
    tag: "Popular",
  },
  {
    id: "tees",
    name: "Basic Tees",
    image:
      "/images/products/men/simple-white-t-shirt-on-soft-blue-background-ai-generative-free-photo.jpg",
    href: "/shop?category=tees",
  },
  {
    id: "acc",
    name: "Atelier",
    image: "/images/products/women/pexels-maghfira-deandra-44055986-7417471.jpg",
    href: "/shop?category=accessories",
  },
];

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
      href: "/shop?category=knitwear",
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
      href: "/shop?category=outerwear",
    },
    {
      name: "Enzyme Wash Chambray",
      color: "Sky Indigo",
      price: "₹2,399",
      image: "/images/products/women/pexels-mart-production-9558711.jpg",
      href: "/shop?category=shirts",
    },
  ],
  kids: [
    {
      name: "Cotton Crew Tee",
      color: "Pure White",
      price: "₹999",
      image: "/images/products/kid/OIP.webp",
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
          const primaryImg = p.images?.[0];
          const fallbackImg =
            fallbackList[idx]?.image ??
            fallbackList[0]?.image ??
            "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp";
          const chosenImage =
            primaryImg && !seenImages.has(primaryImg) ? primaryImg : fallbackImg;
          seenImages.add(chosenImage);
          return {
            name: p.name,
            color: p.tags?.[0] || p.sku || c.label,
            price: money(p.discountedPrice > 0 ? p.discountedPrice : p.price, currency),
            image: chosenImage,
            href: p.slug ? `/product/${p.slug}` : c.href,
          };
        })
      : null;
  const products = dbProducts ?? fallbackList;
  return (
    <div className="flex h-full w-full items-center justify-center px-4 pb-6 pt-24 sm:px-8">
      <div
        className="relative flex w-full max-w-[1140px] overflow-hidden rounded-[40px] border border-black/10 shadow-2xl"
        style={{ height: "min(78svh,760px)", backgroundColor: c.bg }}
      >
        <div className="grid w-full grid-cols-1 items-center gap-6 p-8 sm:p-12 lg:grid-cols-2 lg:gap-10">
          {/* Left: group lookbook image */}
          <div className="relative flex flex-col items-center justify-end">
            <div className="wave-target relative flex h-[38svh] max-h-[430px] w-full max-w-[440px] items-center justify-center overflow-hidden rounded-3xl border border-black/10 bg-white/40 shadow-2xl">
              <Image
                src={c.src}
                alt={`${c.label} collection lookbook`}
                fill
                sizes="(min-width: 1024px) 440px, 90vw"
                className={`object-cover transition-transform duration-700 ${c.imageClass || "object-center"}`}
              />
            </div>
            <div className="stagger mt-4 text-center" style={{ "--d": "0.25s" }}>
              <span className={`text-[11px] font-bold uppercase tracking-[0.2em] ${c.muted}`}>
                {c.eyebrow}
              </span>
              <h2 className="text-6xl font-bold tracking-tight text-ink lg:text-7xl">{c.title}</h2>
            </div>
          </div>

          {/* Right: products */}
          <div>
            <div className="mb-4 flex items-center justify-between">
              <span className={`text-xs font-bold uppercase tracking-[0.15em] ${c.muted}`}>
                Signature Pieces
              </span>
              <Link href={c.href} className={`text-xs font-semibold hover:underline ${c.accent}`}>
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {products.map((prod, i) => (
                <Link
                  key={prod.name}
                  href={prod.href}
                  className="stagger group flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white/80 shadow-sm backdrop-blur-xs hover:shadow-lg"
                  style={{ "--d": `${0.35 + i * 0.12}s` }}
                >
                  <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-page">
                    <Image
                      src={prod.image}
                      alt={prod.name}
                      fill
                      sizes="150px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-2 top-2 flex size-5 items-center justify-center rounded-full bg-white/90 text-[10px] font-bold text-ink shadow-xs">
                      {i + 1}
                    </span>
                  </div>
                  <div className="p-2.5">
                    <p className={`text-[9px] font-semibold uppercase tracking-wide ${c.accent}`}>
                      {prod.color}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] font-semibold leading-tight text-ink">
                      {prod.name}
                    </p>
                    <p className="mt-1 text-[12px] font-bold text-ink">{prod.price}</p>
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

function SparkleStar({ className = "size-3.5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
    </svg>
  );
}

function formatReviewCount(total) {
  const count = Number(total ?? 0);
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K+`;
  if (count > 0) return `${count}+`;
  return "Live";
}

/* ─── Component ───────────────────────────────────────────────────── */

export function Hero({
  banners = [],
  categories: _categories = [],
  storyProducts = {},
  reviewStats = null,
} = {}) {
  const site = useSiteSettings();
  const [copied, setCopied] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard.writeText("LOOM20");
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  /* Hide "scroll" hint after the user scrolls */
  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 60) setHasScrolled(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const rawBannerTitle = banners?.[0]?.title?.trim() ?? "";
  const heroHashtag =
    rawBannerTitle && rawBannerTitle.length <= 20
      ? `#${rawBannerTitle.replace(/^#/, "").toUpperCase()}`
      : "#NEW SEASON";

  const hasLiveReviews = Number(reviewStats?.total ?? 0) > 0;
  const ratingText = hasLiveReviews ? Number(reviewStats.average ?? 5).toFixed(1) : "5.0";
  const badgeText = formatReviewCount(reviewStats?.total);

  /* ── PART A: 3-character editorial collage hero inside the pinned stage. ── */
  const heroLayer = (
    <div className="relative flex h-full w-full items-center overflow-hidden bg-page pt-3 pb-8 lg:py-6">
      {/* Decorative double curved ribbon lines & corner sparkles matching reference layout */}
      <svg
        viewBox="0 0 1440 780"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full text-ink/20"
      >
        <path
          d="M-40 605 C 145 690, 320 620, 470 500 C 660 350, 910 155, 1480 42"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M-40 622 C 150 710, 335 636, 488 514 C 678 364, 926 172, 1480 62"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>

      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <div className="grid grid-cols-3 items-center gap-x-3 gap-y-4 lg:grid-cols-[1.02fr_1fr_0.96fr] lg:grid-rows-[auto_auto] lg:gap-x-6 lg:gap-y-2">
          {/* 1. Top-Left: Editorial serif headline + dark pill CTA */}
          <div className="hero-fade-up relative col-span-3 pt-1 lg:col-span-1 lg:col-start-1 lg:row-start-1 lg:self-end lg:pb-3">
            <SparkleStar className="mb-2 ml-4 hidden size-4 text-[#c99c3c] sm:block" />

            <h1 className="font-display text-[clamp(2.15rem,4.3vw,4.15rem)] leading-[1.03] font-medium tracking-[-0.025em] text-ink">
              <span className="block">Thoughtfully</span>
              <span className="inline-flex flex-wrap items-center gap-2.5 sm:gap-3.5">
                <span>Tailored</span>
                <span className="font-display text-[11px] leading-[1.2] font-normal tracking-normal text-muted sm:text-[13px]">
                  for
                  <br />
                  Everyday Wear
                </span>
              </span>
              <span className="block">Essentials</span>
            </h1>

            <div className="relative mt-5 flex items-center gap-4">
              <Link
                href="/shop"
                className="group inline-flex items-center gap-4 rounded-full bg-inverse px-6 py-3.5 text-[13px] font-medium tracking-[0.01em] text-on-inverse shadow-[0_14px_28px_-14px_rgb(36_36_32/0.55)] transition-all duration-300 ease-out hover:-translate-y-1 hover:bg-accent hover:shadow-[0_20px_34px_-14px_rgb(36_36_32/0.55)] active:translate-y-0 sm:px-7 sm:text-[14px]"
              >
                <span>Explore Now</span>
                <svg
                  width="38"
                  height="12"
                  viewBox="0 0 38 12"
                  fill="none"
                  aria-hidden="true"
                  className="transition-transform duration-300 group-hover:translate-x-1"
                >
                  <path
                    d="M1 6H36M36 6L31.5 1.5M36 6L31.5 10.5"
                    stroke="currentColor"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>

              <SparkleStar className="hidden size-3.5 text-[#c99c3c] sm:block" />
            </div>
          </div>

          {/* 2. Bottom-Left: Kids photo inside vertical olive oval */}
          <div className="col-span-1 col-start-1 row-start-2 self-end justify-self-center lg:col-start-1 lg:row-start-2 lg:mt-2 lg:ml-6 lg:self-start lg:justify-self-start">
            <Link
              href="/shop?category=kids"
              aria-label="Shop Kids collection"
              className="group relative block h-[132px] w-[100px] overflow-hidden rounded-full border border-charcoal/55 bg-[#869648] shadow-[0_16px_32px_-18px_rgb(36_36_32/0.3)] transition-all duration-300 ease-out hover:-translate-y-2 hover:shadow-[0_24px_42px_-18px_rgb(36_36_32/0.38)] sm:h-[188px] sm:w-[144px] lg:h-[224px] lg:w-[172px]"
            >
              <Image
                src="/images/products/kid/kids-hero.jpg"
                alt="Kids collection"
                fill
                sizes="(min-width: 1024px) 172px, 144px"
                className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <span className="rounded-full bg-surface/90 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-ink uppercase shadow-xs">
                  Kids
                </span>
              </span>
            </Link>
          </div>

          {/* 3. Center: Women photo inside tall warm-ochre arch + overlapping View button + hashtag */}
          <div className="col-span-1 col-start-2 row-start-2 justify-self-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <div className="relative flex flex-col items-start">
              <div className="relative">
                <div className="group relative h-[176px] w-[132px] overflow-hidden rounded-t-full rounded-b-[12px] border border-charcoal/60 bg-[#dfd089] shadow-[0_22px_48px_-24px_rgb(36_36_32/0.32)] transition-all duration-300 ease-out hover:-translate-y-2 hover:shadow-[0_30px_56px_-22px_rgb(36_36_32/0.38)] sm:h-[278px] sm:w-[208px] lg:h-[372px] lg:w-[282px] xl:h-[404px] xl:w-[306px]">
                  <Image
                    src="/images/products/women/women-hero.jpg"
                    alt="Women collection"
                    fill
                    priority
                    sizes="(min-width: 1280px) 306px, (min-width: 1024px) 282px, 208px"
                    className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                  />

                  {/* Invisible anchor for ScrollStory video grow animation */}
                  <div
                    data-story-anchor
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-4 left-4 h-[180px] w-[140px] rounded-2xl opacity-0"
                  />
                </div>

                {/* Overlapping dark circular "View" CTA */}
                <Link
                  href="/shop?category=women"
                  aria-label="View Women collection"
                  className="absolute -right-4 bottom-6 z-20 flex size-[52px] items-center justify-center rounded-full bg-inverse font-display text-[13px] font-medium text-on-inverse shadow-[0_14px_28px_-10px_rgb(36_36_32/0.55)] transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-105 hover:bg-accent sm:-right-7 sm:bottom-10 sm:size-[68px] sm:text-[16px] lg:-right-9 lg:bottom-14 lg:size-[84px] lg:text-[19px]"
                >
                  View
                </Link>
              </div>

              <p className="mt-2.5 text-[11px] font-semibold tracking-[0.14em] text-ink uppercase sm:text-[12px] lg:text-[13px]">
                {heroHashtag}
              </p>
            </div>
          </div>

          {/* 4. Top-Right: Men photo inside warm-terracotta circle */}
          <div className="col-span-1 col-start-3 row-start-2 self-end justify-self-center lg:col-start-3 lg:row-start-1 lg:self-start lg:justify-self-end">
            <Link
              href="/shop?category=men"
              aria-label="Shop Men collection"
              className="group relative block size-[104px] overflow-hidden rounded-full border border-charcoal/55 bg-[#d5a17c] shadow-[0_16px_34px_-18px_rgb(36_36_32/0.3)] transition-all duration-300 ease-out hover:-translate-y-2 hover:shadow-[0_24px_42px_-18px_rgb(36_36_32/0.38)] sm:size-[152px] lg:size-[200px] xl:size-[222px]"
            >
              <Image
                src="/images/products/men/men-hero.jpg"
                alt="Men collection"
                fill
                sizes="(min-width: 1280px) 222px, (min-width: 1024px) 200px, 152px"
                className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <span className="rounded-full bg-surface/90 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-ink uppercase shadow-xs">
                  Men
                </span>
              </span>
            </Link>
          </div>

          {/* 5. Mid/Bottom-Right: Sparkle orbit + caption + floating Review pill */}
          <div className="col-span-3 row-start-3 flex flex-col items-center gap-3 lg:col-span-1 lg:col-start-3 lg:row-start-2 lg:items-end lg:self-end">
            {/* Tilted sparkle ellipse + caption on desktop */}
            <div className="relative hidden flex-col items-start lg:flex">
              <svg
                width="176"
                height="62"
                viewBox="0 0 176 62"
                fill="none"
                aria-hidden="true"
                className="-mb-1 self-end text-[#c99c3c]"
              >
                <ellipse
                  cx="88"
                  cy="31"
                  rx="76"
                  ry="11"
                  transform="rotate(20 88 31)"
                  stroke="currentColor"
                  strokeWidth="1.15"
                  strokeOpacity="0.65"
                />
                <path
                  d="M20 4L22.2 10.2L28.5 12.5L22.2 14.8L20 21L17.8 14.8L11.5 12.5L17.8 10.2L20 4Z"
                  fill="currentColor"
                />
                <path
                  d="M154 38L156 43.2L161 45L156 46.8L154 52L152 46.8L147 45L152 43.2L154 38Z"
                  fill="currentColor"
                />
              </svg>

              <p className="max-w-[235px] font-display text-[12.5px] leading-[1.55] text-muted">
                *Transform Everyday Silhouettes into Thoughtfully Crafted Wardrobe Staples
              </p>
            </div>

            {/* Floating Review Pill */}
            <a
              href="#customer-reviews"
              className="group inline-flex items-center gap-4 rounded-full border border-line/80 bg-surface/95 px-5 py-2.5 shadow-[0_14px_34px_-16px_rgb(36_36_32/0.22)] backdrop-blur-xs transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-accent/40 hover:shadow-[0_22px_40px_-16px_rgb(36_36_32/0.28)] sm:px-6 sm:py-3"
            >
              <div>
                <p className="font-display text-[11px] leading-none text-muted">Review</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="font-display text-[16px] font-semibold text-ink tabular-nums">
                    {ratingText}
                  </span>
                  <div className="flex items-center gap-0.5" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className="size-3.5 fill-[#e5b53a] text-[#e5b53a]"
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center -space-x-2">
                <div className="relative size-8 overflow-hidden rounded-full border-2 border-surface bg-page sm:size-9">
                  <Image
                    src="/images/products/men/men-hero.jpg"
                    alt="Customer avatar"
                    fill
                    sizes="36px"
                    className="object-cover object-top"
                  />
                </div>
                <div className="relative size-8 overflow-hidden rounded-full border-2 border-surface bg-page sm:size-9">
                  <Image
                    src="/images/products/women/women-hero.jpg"
                    alt="Customer avatar"
                    fill
                    sizes="36px"
                    className="object-cover object-top"
                  />
                </div>
                <div className="relative size-8 overflow-hidden rounded-full border-2 border-surface bg-page sm:size-9">
                  <Image
                    src="/images/products/kid/kids-hero.jpg"
                    alt="Customer avatar"
                    fill
                    sizes="36px"
                    className="object-cover object-top"
                  />
                </div>
                <div className="relative z-10 flex size-8 items-center justify-center rounded-full border-2 border-surface bg-[#f5cf64] text-[10px] font-bold text-charcoal shadow-xs sm:size-9 sm:text-[11px]">
                  {badgeText}
                </div>
              </div>
            </a>
          </div>
        </div>
      </div>

      {/* Bottom-center circular scroll button */}
      {!hasScrolled && (
        <button
          type="button"
          aria-label="Scroll to explore"
          onClick={() =>
            window.scrollBy({ top: Math.round(window.innerHeight * 0.72), behavior: "smooth" })
          }
          className="scroll-pulse absolute bottom-3 left-1/2 z-20 flex size-9 -translate-x-1/2 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-ink/75 shadow-xs transition-colors hover:border-accent hover:text-accent"
        >
          <ChevronDown aria-hidden="true" className="size-4" />
        </button>
      )}
    </div>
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
        @keyframes floatChar { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
        @keyframes heroUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
        @keyframes scrollPulse { 0%,100%{transform:translateY(0);opacity:.6} 50%{transform:translateY(5px);opacity:1} }
        @keyframes waveHop {
          0%{transform:scale(1,1) rotate(0) translateY(0)}
          15%{transform:scale(1.03,.96) rotate(-5deg) translateY(4px)}
          30%{transform:scale(.97,1.04) rotate(14deg) translateY(-16px)}
          50%{transform:scale(1.04,.96) rotate(-10deg) translateY(-8px)}
          70%{transform:scale(.98,1.02) rotate(10deg) translateY(-4px)}
          85%{transform:scale(1.01,.99) rotate(-3deg) translateY(2px)}
          100%{transform:scale(1,1) rotate(0) translateY(0)}
        }
        .hero-fade-up { animation: heroUp .7s ease both; }
        .hero-headline { font-size:clamp(40px,5vw,68px); line-height:1.04; letter-spacing:-.025em; font-weight:600; }
        .hero-headline em { font-style:italic; font-weight:400; }
        .char-enter { opacity:1; transform:translateY(0) scale(1); transition:opacity 450ms cubic-bezier(.22,1,.36,1) 120ms, transform 450ms cubic-bezier(.22,1,.36,1) 120ms; }
        .char-exit { opacity:0; transform:translateY(-24px) scale(.96); transition:opacity 250ms ease-in, transform 250ms ease-in; pointer-events:none; }
        .float-char { animation: floatChar 4s ease-in-out infinite; }
        .scroll-pulse { animation: scrollPulse 1.6s ease-in-out infinite; }

        /* Scroll-story scenes: ScrollStory sets data-active="1" on the current scene */
        .wave-target { transform-origin:50% 90%; }
        [data-active="1"] .wave-target { animation: waveHop 1.3s cubic-bezier(.34,1.56,.64,1) .15s both; }
        .stagger { opacity:0; transform:translateY(28px); transition:opacity .3s ease, transform .3s ease; }
        [data-active="1"] .stagger { opacity:1; transform:none; transition:opacity .5s ease var(--d,0s), transform .5s ease var(--d,0s); }
      `}</style>

      {/* Pinned scroll sequence: video grows out of the LIVE card, then Men → Women → Kids → Girls pop in */}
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

      {/* Tiered discount bar */}
      <div className="border-b border-line bg-surface py-5 shadow-xs">
        <div className="mx-auto w-full max-w-[1200px] px-6">
          <div className="grid grid-cols-2 items-center gap-4 text-center sm:grid-cols-4 sm:divide-x sm:divide-line">
            {[
              ["10% OFF", "Orders of ₹2,999+"],
              ["15% OFF", "Orders of ₹4,999+"],
              ["20% OFF", "Orders of ₹7,999+"],
            ].map(([off, min]) => (
              <div key={off} className="space-y-0.5">
                <p className="text-h3 font-black tracking-tight text-ink">{off}</p>
                <p className="text-label-sm uppercase text-subtle">{min}</p>
              </div>
            ))}
            <div className="col-span-2 flex flex-col items-center gap-1.5 sm:col-span-1">
              <button
                type="button"
                onClick={handleCopyCode}
                className="group flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-label-md font-bold tracking-wider text-white shadow-xs transition-all hover:bg-accent-hover active:scale-95"
              >
                <span>CODE: LOOM20</span>
                {copied ? (
                  <Check className="size-4 text-white" />
                ) : (
                  <Copy className="size-4 opacity-80 group-hover:opacity-100" />
                )}
              </button>
              <span className="text-[11px] text-subtle">
                {copied ? "Coupon copied!" : "Click to copy code"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Story categories row */}
      <div className="bg-page py-8">
        <div className="mx-auto w-full max-w-[1200px] px-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-label-lg font-bold uppercase tracking-wider text-ink">
              Shop By Style &amp; Category
            </h2>
            <Link href="/shop" className="text-label-sm font-semibold text-accent hover:underline">
              See All &rarr;
            </Link>
          </div>
          <div
            className="flex items-center gap-6 overflow-x-auto pb-3 pt-1 sm:gap-8"
            style={{ scrollbarWidth: "none" }}
          >
            {STORY_CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                href={cat.href}
                className="group flex flex-col items-center gap-2.5 transition-transform duration-200 hover:-translate-y-1"
              >
                <div className="relative size-20 rounded-full p-1 ring-2 ring-line transition-all duration-300 group-hover:shadow-md group-hover:ring-accent sm:size-24">
                  <div className="relative h-full w-full overflow-hidden rounded-full bg-surface">
                    <Image
                      src={cat.image}
                      alt={cat.name}
                      fill
                      sizes="96px"
                      className="object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  </div>
                  {cat.tag && (
                    <span className="absolute -right-1 -top-1 rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-bold uppercase text-white shadow-xs">
                      {cat.tag}
                    </span>
                  )}
                </div>
                <span className="whitespace-nowrap text-label-sm font-semibold text-ink group-hover:text-accent">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
