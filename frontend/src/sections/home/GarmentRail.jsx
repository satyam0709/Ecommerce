"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { HERO_GARMENTS } from "@/constants/heroGarments";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const RAIL_ITEMS = HERO_GARMENTS.map((item, idx) => ({
  ...item,
  indexLabel: String(idx + 1).padStart(2, "0"),
  primarySrc: `/assets/rail/garment-${String(idx + 1).padStart(2, "0")}.png`,
  fallbackSrc: item.image,
}));

const SLOT_CONFIGS = [
  { x: 0, y: 0, scale: 1, opacity: 1, zIndex: 40 },
  { x: 96, y: -6, scale: 0.82, opacity: 0.94, zIndex: 30 },
  { x: 184, y: -11, scale: 0.7, opacity: 0.8, zIndex: 20 },
  { x: 264, y: -16, scale: 0.6, opacity: 0.64, zIndex: 10 },
];

function RailGarmentImage({ item, className = "" }) {
  const [useFallback, setUseFallback] = useState(false);
  const imgRef = useRef(null);
  const src = useFallback ? item.fallbackSrc : item.primarySrc;

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0 && !useFallback) {
      setUseFallback(true);
    }
  }, [useFallback]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={src}
      alt={item.title}
      onError={() => {
        if (!useFallback) setUseFallback(true);
      }}
      className={className}
    />
  );
}

export function GarmentRail() {
  const reducedMotion = usePrefersReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [leaving, setLeaving] = useState(null);
  const [swingTick, setSwingTick] = useState(0);

  const sectionRef = useRef(null);
  const pendulumRefs = useRef([]);
  const swipeStartX = useRef(null);
  const isActiveArea = useRef(false);

  const total = RAIL_ITEMS.length;
  const current = RAIL_ITEMS[activeIndex];

  const triggerStep = useCallback(
    (delta) => {
      setActiveIndex((prev) => {
        const next = (prev + delta + total) % total;
        if (!reducedMotion) {
          setLeaving({
            item: RAIL_ITEMS[prev],
            direction: delta > 0 ? 1 : -1,
            key: `${RAIL_ITEMS[prev].id}-${Date.now()}`,
          });
          setSwingTick((t) => t + 1);
        }
        return next;
      });
    },
    [reducedMotion, total],
  );

  const selectSlot = useCallback(
    (targetIndex) => {
      if (targetIndex === activeIndex) return;
      if (!reducedMotion) {
        setLeaving({
          item: RAIL_ITEMS[activeIndex],
          direction: 1,
          key: `${RAIL_ITEMS[activeIndex].id}-${Date.now()}`,
        });
        setSwingTick((t) => t + 1);
      }
      setActiveIndex(targetIndex);
    },
    [activeIndex, reducedMotion],
  );

  // Damped pendulum swing on hanging garments after rail movement
  useEffect(() => {
    if (reducedMotion || swingTick === 0) return;
    pendulumRefs.current.forEach((el, idx) => {
      if (!el || typeof el.animate !== "function") return;
      const amp = Math.max(1.8, 4.8 - idx * 0.7);
      el.animate(
        [
          { transform: "rotate(0deg)" },
          { transform: `rotate(${amp}deg)` },
          { transform: `rotate(${-amp * 0.65}deg)` },
          { transform: `rotate(${amp * 0.3}deg)` },
          { transform: "rotate(0deg)" },
        ],
        {
          duration: 680,
          delay: idx * 35,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        },
      );
    });
  }, [reducedMotion, swingTick]);

  // Clear outgoing leaving garment after exit transition
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = window.setTimeout(() => setLeaving(null), 460);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  // Keyboard ArrowLeft / ArrowRight support when section is hovered, focused, or in viewport center
  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

      const section = sectionRef.current;
      let inCenter = false;
      if (section) {
        const rect = section.getBoundingClientRect();
        const mid = window.innerHeight * 0.5;
        inCenter = rect.top <= mid && rect.bottom >= mid;
      }

      if (!isActiveArea.current && !inCenter) return;
      event.preventDefault();
      triggerStep(event.key === "ArrowRight" ? 1 : -1);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerStep]);

  const handlePointerDown = (event) => {
    swipeStartX.current = event.clientX;
  };

  const handlePointerUp = (event) => {
    if (swipeStartX.current === null) return;
    const dx = event.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) >= 40) {
      triggerStep(dx < 0 ? 1 : -1);
    }
  };

  const visibleSlots = SLOT_CONFIGS.map((cfg, slot) => {
    const idx = (activeIndex + slot) % total;
    return { item: RAIL_ITEMS[idx], idx, slot, cfg };
  });

  return (
    <section
      ref={sectionRef}
      aria-label="Garment rail"
      onMouseEnter={() => {
        isActiveArea.current = true;
      }}
      onMouseLeave={() => {
        isActiveArea.current = false;
      }}
      onFocusCapture={() => {
        isActiveArea.current = true;
      }}
      onBlurCapture={() => {
        isActiveArea.current = false;
      }}
      className="relative flex min-h-[calc(100svh-72px)] w-full items-center overflow-hidden border-b border-line bg-page py-12 text-ink lg:py-16"
    >
      <Container className="w-full">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.2fr_0.9fr] lg:gap-14">
          {/* Left: Slightly tilted thin black rail with overlapping hanging garments */}
          <div
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            className="relative flex h-[380px] touch-pan-y select-none items-center sm:h-[460px] lg:h-[520px]"
          >
            {/* Slightly tilted thin black rod */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[14%] right-[-6%] left-[-6%] z-0 h-[2px] -rotate-[2.5deg] bg-charcoal"
            >
              <span className="absolute -top-[3px] left-2 size-2 rounded-full bg-charcoal" />
              <span className="absolute -top-[3px] right-2 size-2 rounded-full bg-charcoal" />
            </div>

            {/* Outgoing front garment sliding off to the left (or right on prev) */}
            {leaving ? (
              <motion.div
                key={leaving.key}
                initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
                animate={{
                  x: leaving.direction > 0 ? -360 : 320,
                  y: leaving.direction > 0 ? 18 : -14,
                  rotate: leaving.direction > 0 ? -7 : 7,
                  opacity: 0,
                  scale: 0.94,
                }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute top-[14%] left-2 z-50 w-[210px] sm:left-6 sm:w-[270px] lg:w-[310px]"
              >
                <div className="mx-auto h-6 w-[2px] bg-charcoal/80" />
                <div className="aspect-[3/4] w-full overflow-hidden">
                  <RailGarmentImage
                    item={leaving.item}
                    className="garment-shadow size-full object-contain mix-blend-multiply"
                  />
                </div>
              </motion.div>
            ) : null}

            {/* Overlapping garments hanging on the rail */}
            {visibleSlots.map(({ item, idx, slot, cfg }) => {
              const isFront = slot === 0;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={() => (isFront ? triggerStep(1) : selectSlot(idx))}
                  aria-label={
                    isFront ? `${item.title} — show next garment` : `Select ${item.title}`
                  }
                  initial={false}
                  animate={{
                    x: cfg.x,
                    y: cfg.y,
                    scale: cfg.scale,
                    opacity: cfg.opacity,
                  }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.48,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ zIndex: cfg.zIndex }}
                  className="group absolute top-[14%] left-2 w-[210px] origin-top-left cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-focus sm:left-6 sm:w-[270px] lg:w-[310px]"
                >
                  <div
                    ref={(el) => {
                      pendulumRefs.current[slot] = el;
                    }}
                    style={{ transformOrigin: "50% 0%" }}
                  >
                    {/* Hanger stem attached to the tilted black rod */}
                    <div aria-hidden="true" className="mx-auto flex flex-col items-center">
                      <span className="size-2 rounded-full border border-charcoal bg-page" />
                      <span className="h-5 w-[2px] bg-charcoal/80" />
                    </div>
                    <div className="aspect-[3/4] w-full overflow-hidden">
                      <RailGarmentImage
                        item={item}
                        className="garment-shadow size-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Right: Crossfading garment specifications + arrows */}
          <div className="relative flex flex-col justify-between">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: reducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <div className="flex items-center gap-3">
                  <span className="text-label-md font-bold tracking-[0.18em] text-accent tabular-nums">
                    {current.indexLabel} / {String(total).padStart(2, "0")}
                  </span>
                  <span className="h-[1px] w-8 bg-line-strong" />
                  <span className="text-label-sm font-medium text-muted uppercase tracking-wider">
                    {current.badge}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-[44px]">
                    {current.title}
                  </h2>
                  <p className="mt-1 text-body-lg italic text-muted">{current.colorName}</p>
                </div>

                <p className="max-w-md text-body text-muted sm:text-body-lg">
                  {current.description}
                </p>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-4 text-body-sm">
                  <div>
                    <dt className="font-semibold tracking-wider text-subtle uppercase">Fabric</dt>
                    <dd className="mt-1 font-medium text-ink">{current.material}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold tracking-wider text-subtle uppercase">Fit</dt>
                    <dd className="mt-1 font-medium text-ink">{current.fit}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold tracking-wider text-subtle uppercase">Sizes</dt>
                    <dd className="mt-1 font-medium text-ink">{current.sizes}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold tracking-wider text-subtle uppercase">Price</dt>
                    <dd className="mt-1 text-label-lg font-bold text-ink">{current.price}</dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <ButtonLink href={current.href} variant="primary" size="md">
                    <span>View piece</span>
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </ButtonLink>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => triggerStep(-1)}
                      aria-label="Previous garment"
                      className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:border-accent hover:text-accent"
                    >
                      <ArrowLeft aria-hidden="true" className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerStep(1)}
                      aria-label="Next garment"
                      className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:border-accent hover:text-accent"
                    >
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </Container>
    </section>
  );
}
