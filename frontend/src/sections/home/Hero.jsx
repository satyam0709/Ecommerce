"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Copy, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CursorHeadCharacter } from "@/components/home/CursorHeadCharacter";
import ScrollStory from "@/components/home/ScrollStory";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { money } from "@/lib/format";
import { useSiteSettings } from "@/lib/site-settings";

/* ─── Static data ─────────────────────────────────────────────────── */

const CHARACTER_PRESETS = {
  men: {
    key: "men",
    src: "/models/men.glb",
    label: "Men",
    buttonLabel: "Shop Men",
    circleColor: "#E8EBE2",
    href: "/shop?category=men",
  },
  women: {
    key: "women",
    src: "/models/women.glb",
    label: "Women",
    buttonLabel: "Shop Women",
    circleColor: "#EFE4D8",
    href: "/shop?category=women",
  },
  child: {
    key: "child",
    src: "/models/kids.glb",
    label: "Kids",
    buttonLabel: "Shop Kids",
    circleColor: "#D8CBB8",
    href: "/shop?category=kids",
  },
};

const SILHOUETTE_KEYS = ["men", "women", "child"];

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
      image: "/images/products/kid/OIP.webp",
      href: "/shop?category=kids",
    },
  ],
};

/* Scroll-story characters. Defined once at module level so the array is stable. */
const STORY_CHARACTERS = [
  {
    id: "men",
    preset: "men",
    label: "Men",
    bg: "#E8EBE2",
    src: "/models/men.glb",
    eyebrow: "Curated Runway · 02",
    title: "MEN",
    href: "/shop?category=men",
    muted: "text-charcoal/70",
    accent: "text-accent",
  },
  {
    id: "women",
    preset: "women",
    label: "Women",
    bg: "#EFE4D8",
    src: "/models/women.glb",
    eyebrow: "Curated Runway · 03",
    title: "WOMEN",
    href: "/shop?category=women",
    muted: "text-tan/70",
    accent: "text-tan",
  },
  {
    id: "kids",
    preset: "child",
    label: "Kids",
    bg: "#D8CBB8",
    src: "/models/kids.glb",
    eyebrow: "Curated Runway · 04",
    title: "KIDS",
    href: "/shop?category=kids",
    muted: "text-tan/70",
    accent: "text-tan",
  },
];

/* One scroll-story scene (character + greeting + products).
   ScrollStory sets data-active="1" on the scene while it is the current one,
   and the CSS below uses that to play the wave, the bubble and the card stagger. */
function StoryScene({ c, pointerRef, liveProducts, currency = "INR" }) {
  const dbProducts =
    Array.isArray(liveProducts) && liveProducts.length > 0
      ? liveProducts.slice(0, 3).map((p) => ({
          name: p.name,
          color: p.tags?.[0] || p.sku || c.label,
          price: money(p.discountedPrice > 0 ? p.discountedPrice : p.price, currency),
          image:
            p.images?.[0] ||
            (c.id === "women"
              ? "/images/products/women/pexels-arina-dmitrieva-66352626-14440412.jpg"
              : c.id === "kids"
                ? "/images/products/kid/OIP.webp"
                : "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp"),
          href: p.slug ? `/product/${p.slug}` : c.href,
        }))
      : null;
  const products = dbProducts ?? SCENE_PRODUCTS[c.id] ?? [];
  return (
    <div className="flex h-full w-full items-center justify-center px-4 pb-6 pt-24 sm:px-8">
      <div
        className="relative flex w-full max-w-[1140px] overflow-hidden rounded-[40px] border border-black/10 shadow-2xl"
        style={{ height: "min(78svh,760px)", backgroundColor: c.bg }}
      >
        <div className="grid w-full grid-cols-1 items-center gap-6 p-8 sm:p-12 lg:grid-cols-2 lg:gap-10">
          {/* Left: character */}
          <div className="relative flex flex-col items-center justify-end">
            <div className="wave-target relative flex h-[40svh] max-h-[460px] w-full items-end justify-center">
              <div className="pointer-events-none absolute bottom-0 left-1/2 h-8 w-56 -translate-x-1/2 rounded-full bg-black/15 blur-lg" />
              <CursorHeadCharacter
                presetKey={c.preset}
                src={c.src}
                alt={`${c.label} character`}
                width={340}
                height={460}
                priority
                pointerRef={pointerRef}
                className="h-full w-full drop-shadow-2xl select-none"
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

/* ─── Component ───────────────────────────────────────────────────── */

export function Hero({ banners = [], categories: _categories = [], storyProducts = {} } = {}) {
  const site = useSiteSettings();
  const [copied, setCopied] = useState(false);
  const [activeSilhouette, setActiveSilhouette] = useState("men");
  const [userInteracted, setUserInteracted] = useState(false);
  const [isHoveringVisual, setIsHoveringVisual] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [greetTick, setGreetTick] = useState(0);

  const reducedMotion = usePrefersReducedMotion();

  const heroPointerRef = useRef({ x: 0, y: 0, active: false });
  const heroGlowRef = useRef(null);

  /* Full-screen cursor tracking for hero character head & eyes */
  useEffect(() => {
    const onMove = (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      const x = Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
      const y = Math.max(-1, Math.min(1, (e.clientY / h) * 2 - 1));
      heroPointerRef.current = { x, y, active: true };
      if (heroGlowRef.current) {
        heroGlowRef.current.style.transform = `translate3d(${(x * 28).toFixed(1)}px, ${(y * 22).toFixed(1)}px, 0)`;
      }
    };
    const onLeave = () => {
      heroPointerRef.current = { x: 0, y: 0, active: false };
      if (heroGlowRef.current) {
        heroGlowRef.current.style.transform = "translate3d(0px, 0px, 0)";
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  /* Hero tab auto-rotation */
  useEffect(() => {
    if (userInteracted || isHoveringVisual || reducedMotion) return;
    const timer = setInterval(() => {
      setActiveSilhouette((prev) => {
        const i = SILHOUETTE_KEYS.indexOf(prev);
        return SILHOUETTE_KEYS[(i + 1) % SILHOUETTE_KEYS.length];
      });
    }, 6000);
    return () => clearInterval(timer);
  }, [userInteracted, isHoveringVisual, reducedMotion]);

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

  const currentPreset = CHARACTER_PRESETS[activeSilhouette] || CHARACTER_PRESETS.men;
  const activePillIndex = SILHOUETTE_KEYS.indexOf(activeSilhouette);

  /* ── PART A: the 2-column hero. It lives INSIDE the pinned stage. ── */
  const heroLayer = (
    <div className="relative flex h-full w-full items-center pt-4 pb-6">
      <div className="mx-auto w-full max-w-[1200px] px-6">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          {/* LEFT: text */}
          <div className="hero-fade-up z-10 flex flex-col justify-center">
            <div className="mb-4 inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/80 shadow-xs backdrop-blur-xs">
                <span className="size-1.5 rounded-full bg-accent" />
                {banners?.[0]?.title || "New Season Runway · 2026"}
              </span>
            </div>
            <h1 className="hero-headline text-ink">
              Everyday essentials, <em>thoughtfully</em> made.
            </h1>
            <p className="mt-5 max-w-[480px] text-[17px] leading-[1.65] text-muted">
              A considered clothing label for everyday wear. Simple silhouettes, honest materials,
              and pieces designed to stay in rotation across men, women, and kids.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/shop"
                className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-accent px-7 py-4 text-[14px] font-medium tracking-[0.02em] text-white shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-md active:translate-y-0"
              >
                <span>Explore Collection</span>
                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1.5" />
              </Link>
              <Link
                href={currentPreset.href}
                className="group relative inline-flex h-[52px] min-w-[140px] items-center justify-center overflow-hidden rounded-full border-[1.5px] border-accent bg-transparent px-7 text-[14px] font-medium tracking-[0.02em] text-charcoal transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent/10 active:translate-y-0"
              >
                {SILHOUETTE_KEYS.map((key) => (
                  <span
                    key={key}
                    className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ${
                      activeSilhouette === key
                        ? "translate-y-0 opacity-100"
                        : "pointer-events-none translate-y-2 opacity-0"
                    }`}
                  >
                    {CHARACTER_PRESETS[key].buttonLabel}
                  </span>
                ))}
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-3.5 border-t border-line/60 pt-5">
              <button
                type="button"
                onClick={handleCopyCode}
                className="group inline-flex items-center gap-2 rounded-full border border-dashed border-accent bg-accent/5 px-4 py-1.5 text-[13px] font-semibold tracking-wider text-charcoal transition-all duration-200 hover:bg-accent/15 active:scale-95"
              >
                <span className="font-mono">CODE: LOOM20</span>
                {copied ? (
                  <Check className="size-3.5 text-success" />
                ) : (
                  <Copy className="size-3.5 text-accent opacity-80 group-hover:opacity-100" />
                )}
              </button>
              <span className="text-[14px] text-muted">
                {copied ? (
                  <span className="font-medium text-success">Copied to clipboard!</span>
                ) : (
                  "Get 20% off your first order"
                )}
              </span>
            </div>
          </div>

          {/* RIGHT: character visual */}
          <div
            className="relative flex flex-col items-center"
            onMouseEnter={() => setIsHoveringVisual(true)}
            onMouseLeave={() => setIsHoveringVisual(false)}
          >
            <div
              onPointerEnter={() => setGreetTick((n) => n + 1)}
              className="relative w-full max-w-[420px] overflow-hidden rounded-[32px] shadow-2xl"
              style={{ background: currentPreset.circleColor, transition: "background 400ms ease" }}
            >
              <div
                ref={heroGlowRef}
                className="pointer-events-none absolute left-1/2 top-[38%] size-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55 blur-2xl transition-transform duration-300 ease-out"
                style={{
                  background: currentPreset.circleColor,
                  transition: "background 400ms ease, transform 300ms ease-out",
                }}
              />
              <div className="relative flex h-[min(420px,54svh)] items-end justify-center overflow-hidden">
                {SILHOUETTE_KEYS.map((key) => {
                  const p = CHARACTER_PRESETS[key];
                  const cur = activeSilhouette === key;
                  return (
                    <div
                      key={key}
                      className={`float-char absolute inset-0 flex items-end justify-center ${cur ? "char-enter" : "char-exit pointer-events-none"}`}
                    >
                      <CursorHeadCharacter
                        presetKey={key}
                        src={p.src}
                        alt={`${p.label} character`}
                        width={340}
                        height={460}
                        priority={key === "men"}
                        pointerRef={heroPointerRef}
                        greetTrigger={greetTick}
                        isActive={cur}
                        className="h-full w-full select-none drop-shadow-xl"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Invisible anchor for ScrollStory video grow animation – no visible card shown */}
              <div
                data-story-anchor
                aria-hidden="true"
                className="pointer-events-none absolute bottom-4 left-4 h-[200px] w-[150px] rounded-2xl opacity-0"
              />
            </div>

            <div className="relative mt-3.5 flex items-center rounded-full border border-line bg-surface p-1 shadow-xs">
              <span
                className="absolute bottom-1 top-1 rounded-full bg-accent shadow-sm transition-transform duration-300"
                style={{
                  width: `calc(${100 / SILHOUETTE_KEYS.length}% - 4px)`,
                  left: "4px",
                  transform: `translateX(calc(${activePillIndex} * 100%))`,
                }}
              />
              {SILHOUETTE_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setUserInteracted(true);
                    setActiveSilhouette(key);
                  }}
                  className={`relative z-10 min-w-[80px] rounded-full px-5 py-2 text-[13px] font-semibold transition-colors duration-200 ${
                    activeSilhouette === key ? "text-white" : "text-ink/70 hover:text-ink"
                  }`}
                >
                  {CHARACTER_PRESETS[key].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {!hasScrolled && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-1.5 text-center">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-ink/40">
            Scroll to explore
          </span>
          <ChevronDown className="scroll-pulse size-5 text-accent" />
        </div>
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

      {/* Pinned scroll sequence: video grows out of the LIVE card, then Men → Women → Kids pop in and say hi */}
      <ScrollStory
        hero={heroLayer}
        introVideo="/Walking_video.mp4"
        introOverlay={introOverlay}
        characters={STORY_CHARACTERS}
        renderScene={(c, _i, { pointerRef }) => (
          <StoryScene
            c={c}
            pointerRef={pointerRef}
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
