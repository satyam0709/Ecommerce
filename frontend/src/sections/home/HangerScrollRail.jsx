"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const FRAME_COUNT = 40;

const getFrameSrc = (index) =>
  `/multi_pic_hanger/ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;

/* Curated garment metadata synced to the 40-frame hanger sequence */
const HANGER_PRODUCTS = [
  {
    id: "overshirt-bone",
    name: "Overshirt",
    color: "Bone",
    description:
      "Structured twin-pocket overshirt designed as an effortless everyday top layer.",
    material: "100% Brushed Cotton Twill",
    fit: "Relaxed Boxy Fit",
    sizes: "XS · S · M · L · XL",
    price: "₹3,499",
    href: "/product/bone-cotton-overshirt",
  },
  {
    id: "camp-shirt-stone",
    name: "Camp Shirt",
    color: "Stone",
    description:
      "Breathable open-collar short-sleeve shirt cut for crisp warm-weather drape.",
    material: "Linen-Cotton Blend",
    fit: "Easy Straight Fit",
    sizes: "XS · S · M · L · XL",
    price: "₹2,799",
    href: "/product/stone-linen-camp-shirt",
  },
  {
    id: "chore-jacket-olive",
    name: "Chore Jacket",
    color: "Olive",
    description:
      "Utilitarian workwear silhouette finished with deep patch pockets and tonal stitching.",
    material: "Heavyweight Organic Canvas",
    fit: "Tailored Workwear Fit",
    sizes: "S · M · L · XL",
    price: "₹4,899",
    href: "/product/olive-canvas-chore-jacket",
  },
  {
    id: "overcoat-charcoal",
    name: "Overcoat",
    color: "Charcoal",
    description:
      "Longline notch-lapel coat built for clean proportion and cold-morning layering.",
    material: "Double-Faced Wool Blend",
    fit: "Longline Tailored Fit",
    sizes: "S · M · L · XL",
    price: "₹8,999",
    href: "/product/charcoal-wool-overcoat",
  },
  {
    id: "cable-knit-navy",
    name: "Cable Knit",
    color: "Navy",
    description:
      "Textured heritage cable sweater knitted for warmth without excess bulk.",
    material: "Extrafine Merino Wool",
    fit: "Classic Crew Fit",
    sizes: "XS · S · M · L · XL",
    price: "₹4,299",
    href: "/product/navy-merino-cable-knit",
  },
  {
    id: "shirt-jacket-rust",
    name: "Shirt Jacket",
    color: "Rust",
    description:
      "Soft-ribbed corduroy layer bridging mid-weight shirting and outerwear.",
    material: "8-Wale Cotton Corduroy",
    fit: "Regular Layering Fit",
    sizes: "S · M · L · XL",
    price: "₹4,499",
    href: "/product/rust-corduroy-shirt-jacket",
  },
  {
    id: "bomber-black",
    name: "Bomber",
    color: "Black",
    description:
      "Streamlined zip-front bomber with ribbed trims and weather-ready matte finish.",
    material: "Recycled Matte Nylon Shell",
    fit: "Modern Regular Fit",
    sizes: "S · M · L · XL · XXL",
    price: "₹5,499",
    href: "/product/black-matte-bomber-jacket",
  },
];

export function HangerScrollRail() {
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const canvasWrapRef = useRef(null);
  const canvasRef = useRef(null);
  const imagesRef = useRef(new Array(FRAME_COUNT));
  const currentFrameRef = useRef(0);
  const canvasMetricsRef = useRef({ width: 0, height: 0, dpr: 1 });

  const [activeIndex, setActiveIndex] = useState(0);

  const getDrawableFrame = useCallback((targetIndex) => {
    const images = imagesRef.current;
    const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, targetIndex));
    const exact = images[clamped];
    if (exact && exact.complete && exact.naturalWidth > 0) {
      return exact;
    }

    for (let offset = 1; offset < FRAME_COUNT; offset += 1) {
      const prev = clamped - offset;
      if (prev >= 0) {
        const candidate = images[prev];
        if (candidate && candidate.complete && candidate.naturalWidth > 0) {
          return candidate;
        }
      }
      const next = clamped + offset;
      if (next < FRAME_COUNT) {
        const candidate = images[next];
        if (candidate && candidate.complete && candidate.naturalWidth > 0) {
          return candidate;
        }
      }
    }

    return null;
  }, []);

  const drawCoverImage = useCallback((ctx, img, width, height, alpha = 1) => {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const offsetX = (width - drawW) * 0.5;
    const offsetY = (height - drawH) * 0.5;

    ctx.globalAlpha = alpha;
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }, []);

  const drawFrame = useCallback(
    (frameFloat) => {
      const canvas = canvasRef.current;
      const wrap = canvasWrapRef.current;
      if (!canvas || !wrap) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      let { width, height, dpr } = canvasMetricsRef.current;
      if (!width || !height) {
        const rect = wrap.getBoundingClientRect();
        width = rect.width;
        height = rect.height;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (!width || !height) return;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvasMetricsRef.current = { width, height, dpr };
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#E9E6E1";
      ctx.fillRect(0, 0, width, height);

      const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, frameFloat));
      const baseIdx = Math.floor(clamped);
      const nextIdx = Math.min(FRAME_COUNT - 1, baseIdx + 1);
      const alpha = clamped - baseIdx;

      const baseImg = getDrawableFrame(baseIdx);
      if (baseImg) {
        drawCoverImage(ctx, baseImg, width, height, 1);
      }

      if (alpha > 0.01 && nextIdx !== baseIdx) {
        const nextImg = getDrawableFrame(nextIdx);
        if (nextImg && nextImg !== baseImg) {
          drawCoverImage(ctx, nextImg, width, height, alpha);
        }
      }

      ctx.globalAlpha = 1;
    },
    [drawCoverImage, getDrawableFrame],
  );

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const rect = wrap.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    if (!width || !height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvasMetricsRef.current = { width, height, dpr };

    drawFrame(currentFrameRef.current);
  }, [drawFrame]);

  // Preload all 40 frames (or frame 0 when reduced motion is enabled)
  useEffect(() => {
    let cancelled = false;
    const totalToLoad = reducedMotion ? 1 : FRAME_COUNT;

    for (let i = 0; i < totalToLoad; i += 1) {
      const img = new window.Image();
      img.decoding = "async";
      imagesRef.current[i] = img;

      img.onload = () => {
        if (cancelled) return;
        const curr = Math.round(currentFrameRef.current);
        if (i === curr || (i === 0 && !getDrawableFrame(curr))) {
          drawFrame(currentFrameRef.current);
        }
      };

      img.src = getFrameSrc(i);
    }

    return () => {
      cancelled = true;
    };
  }, [drawFrame, getDrawableFrame, reducedMotion]);

  // Sharp Retina resize listener
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return undefined;

    resizeCanvas();

    const handleResize = () => {
      resizeCanvas();
      if (!reducedMotion) {
        ScrollTrigger.refresh();
      }
    };

    window.addEventListener("resize", handleResize);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
    observer?.observe(wrap);

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [reducedMotion, resizeCanvas]);

  // Pinned GSAP ScrollTrigger mapping scroll progress -> blended frame 0..39 & product 0..6
  useEffect(() => {
    if (reducedMotion) return undefined;
    const section = sectionRef.current;
    if (!section) return undefined;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const playhead = { frame: 0 };

      gsap.to(playhead, {
        frame: FRAME_COUNT - 1,
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top 72px",
          end: "bottom bottom",
          scrub: 1.1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const nextProduct = Math.min(
              HANGER_PRODUCTS.length - 1,
              Math.floor(self.progress * HANGER_PRODUCTS.length),
            );
            setActiveIndex((prev) => (prev === nextProduct ? prev : nextProduct));
          },
        },
        onUpdate: () => {
          if (Math.abs(playhead.frame - currentFrameRef.current) > 0.002) {
            currentFrameRef.current = playhead.frame;
            drawFrame(playhead.frame);
          }
        },
      });
    }, sectionRef);

    return () => {
      ctx.revert();
    };
  }, [drawFrame, reducedMotion]);

  const product = HANGER_PRODUCTS[activeIndex];
  const counterLabel = `${String(activeIndex + 1).padStart(2, "0")} / ${String(
    HANGER_PRODUCTS.length,
  ).padStart(2, "0")}`;

  const renderDetails = () => (
    <div className="space-y-2.5 sm:space-y-4 lg:space-y-5">
      <div className="flex items-center gap-3">
        <span
          data-hanger-counter="true"
          className="text-xs font-bold tracking-[0.18em] text-accent tabular-nums sm:text-label-md"
        >
          {counterLabel}
        </span>
        <span className="h-[1px] w-6 bg-charcoal/25 sm:w-8" />
        <span className="text-[11px] font-medium tracking-wider text-charcoal/70 uppercase sm:text-label-sm">
          Curated Rail
        </span>
      </div>

      <h2 className="font-serif text-2xl leading-[1.06] font-semibold tracking-tight text-charcoal sm:text-4xl lg:text-[46px]">
        {product.name}{" "}
        <span className="font-normal text-charcoal/80">
          in <em className="italic">{product.color}</em>
        </span>
      </h2>

      <p className="line-clamp-2 max-w-md text-body-sm text-charcoal/80 sm:line-clamp-none sm:text-body-lg">
        {product.description}
      </p>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-y border-charcoal/15 py-2.5 text-body-sm sm:gap-x-6 sm:gap-y-3 sm:py-3.5 lg:py-4">
        <div>
          <dt className="text-[10px] font-semibold tracking-wider text-charcoal/60 uppercase sm:text-xs">
            Material
          </dt>
          <dd className="mt-0.5 truncate font-medium text-charcoal sm:mt-1">{product.material}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold tracking-wider text-charcoal/60 uppercase sm:text-xs">
            Fit
          </dt>
          <dd className="mt-0.5 truncate font-medium text-charcoal sm:mt-1">{product.fit}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold tracking-wider text-charcoal/60 uppercase sm:text-xs">
            Sizes
          </dt>
          <dd className="mt-0.5 font-medium text-charcoal sm:mt-1">{product.sizes}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold tracking-wider text-charcoal/60 uppercase sm:text-xs">
            Price
          </dt>
          <dd className="mt-0.5 text-base font-bold text-charcoal sm:mt-1 sm:text-label-lg">
            {product.price}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-3 pt-0.5 sm:gap-4 sm:pt-1">
        <ButtonLink href={product.href} variant="primary" size="sm" className="sm:h-11 sm:px-6 sm:text-label-md">
          <span>View details</span>
          <ArrowRight aria-hidden="true" className="size-4" />
        </ButtonLink>

        {reducedMotion ? (
          <div className="flex flex-wrap gap-1.5">
            {HANGER_PRODUCTS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`rounded-full px-3 py-1 text-label-sm font-medium transition-colors ${
                  idx === activeIndex
                    ? "bg-charcoal text-cream"
                    : "border border-charcoal/20 text-charcoal hover:border-charcoal"
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );

  if (reducedMotion) {
    return (
      <section
        ref={sectionRef}
        aria-label="Hanger collection showcase"
        style={{ backgroundColor: "#E9E6E1" }}
        className="relative flex min-h-[calc(100svh-72px)] w-full flex-col justify-between overflow-hidden border-b border-line text-charcoal lg:flex-row lg:items-center"
      >
        <div
          ref={canvasWrapRef}
          style={{
            maskImage: "linear-gradient(to right, black 82%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to right, black 82%, transparent 100%)",
          }}
          className="relative h-[42svh] min-h-[260px] w-full shrink-0 lg:h-[calc(100svh-72px)] lg:w-[60%]"
        >
          <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />
        </div>

        <div className="relative z-10 w-full px-5 py-8 sm:px-8 lg:w-[40%] lg:pr-12 lg:pl-4">
          {renderDetails()}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Hanger collection showcase"
      style={{ backgroundColor: "#E9E6E1" }}
      className="relative h-[460vh] w-full border-b border-line text-charcoal"
    >
      <div
        ref={stageRef}
        style={{ backgroundColor: "#E9E6E1" }}
        className="sticky top-[72px] flex h-[calc(100svh-72px)] w-full flex-col justify-between overflow-hidden lg:flex-row lg:items-center"
      >
        <div
          ref={canvasWrapRef}
          className="relative h-[38svh] min-h-[190px] w-full shrink-0 [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] sm:h-[42svh] lg:h-full lg:w-[60%] lg:[mask-image:linear-gradient(to_right,black_82%,transparent_100%)]"
        >
          <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />
        </div>

        <div className="relative z-10 w-full px-5 pt-2 pb-5 sm:px-8 sm:pb-8 lg:w-[40%] lg:py-12 lg:pr-12 lg:pl-4">
          {renderDetails()}
        </div>
      </div>
    </section>
  );
}
