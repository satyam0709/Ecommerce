"use client";

import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import { useCallback } from "react";

const DEPTH_SPRING = { stiffness: 60, damping: 18, mass: 0.6 };
const LIGHT_SPRING = { stiffness: 120, damping: 24, mass: 0.5 };

/**
 * Mouse-driven depth for the hero (desktop only).
 * - imgX  : photo drifts slightly AGAINST the cursor (feels far away)
 * - textX : copy drifts slightly WITH the cursor (feels close)
 * - spotlight : warm radial light that follows the cursor
 */
export function useHeroPointer(enabled) {
  const nx = useMotionValue(0);
  const lightX = useMotionValue(-600);
  const lightY = useMotionValue(-600);

  const smoothNx = useSpring(nx, DEPTH_SPRING);
  const smoothLightX = useSpring(lightX, LIGHT_SPRING);
  const smoothLightY = useSpring(lightY, LIGHT_SPRING);

  const imgX = useTransform(smoothNx, [-1, 1], [18, -18]);
  const textX = useTransform(smoothNx, [-1, 1], [-6, 6]);

  const spotlight = useMotionTemplate`radial-gradient(520px circle at ${smoothLightX}px ${smoothLightY}px, rgba(255, 214, 170, 0.42), transparent 62%)`;

  const onMouseMove = useCallback(
    (event) => {
      if (!enabled) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      nx.set((x / rect.width) * 2 - 1);
      lightX.set(x);
      lightY.set(y);
    },
    [enabled, nx, lightX, lightY],
  );

  const onMouseLeave = useCallback(() => {
    nx.set(0);
    lightX.set(-600);
    lightY.set(-600);
  }, [nx, lightX, lightY]);

  return { imgX, textX, spotlight, onMouseMove, onMouseLeave };
}

/** Warm light that follows the cursor. Sits between the photo and the copy. */
export function HeroSpotlight({ spotlight, enabled }) {
  if (!enabled) return null;
  return (
    <motion.div
      aria-hidden="true"
      style={{ background: spotlight }}
      className="pointer-events-none absolute inset-0 z-[2] hidden md:block"
    />
  );
}

/**
 * Seasonal badge: pulsing halo + slowly rotating text ring + big discount number.
 * Keeps the same position classes as the old badge.
 */
export function SeasonBadge({ maxDiscountPercent = 30, reducedMotion = false }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={reducedMotion ? false : { opacity: 0, scale: 0.85, rotate: -10 }}
      animate={
        reducedMotion
          ? { opacity: 1 }
          : { opacity: 1, scale: 1, rotate: -6, y: [0, -8, 0] }
      }
      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              opacity: { duration: 0.6, delay: 0.5 },
              scale: { duration: 0.6, delay: 0.5 },
              y: { duration: 4.5, repeat: Infinity, ease: "easeInOut" },
            }
      }
      className="pointer-events-none absolute top-8 right-6 z-20 size-28 md:top-6 md:right-[265px] lg:right-[285px] xl:right-[315px]"
    >
      {!reducedMotion && (
        <span
          className="absolute inset-0 animate-ping rounded-full bg-accent/30"
          style={{ animationDuration: "2.8s" }}
        />
      )}

      <span className="relative flex size-full flex-col items-center justify-center rounded-full border-2 border-white/40 bg-accent text-white shadow-lg">
        <svg
          viewBox="0 0 100 100"
          className={reducedMotion ? "absolute inset-0 size-full" : "absolute inset-0 size-full animate-spin"}
          style={reducedMotion ? undefined : { animationDuration: "16s" }}
        >
          <defs>
            <path
              id="heroBadgeRing"
              d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0"
            />
          </defs>
          <text
            fill="white"
            fontSize="9"
            fontWeight="700"
            letterSpacing="1.6"
            opacity="0.92"
          >
            <textPath href="#heroBadgeRing">NEW SEASON • SHOP NOW • SALE •</textPath>
          </text>
        </svg>

        <span className="relative text-[9px] font-semibold tracking-wide opacity-90">
          Up to
        </span>
        <span className="relative text-2xl leading-none font-extrabold">
          {maxDiscountPercent}%
        </span>
        <span className="relative text-[10px] font-bold tracking-widest">OFF</span>
      </span>
    </motion.div>
  );
}

/** Small "scroll" mouse indicator, centered above the marquee (desktop only). */
export function ScrollCue({ reducedMotion = false }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-16 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-1.5 lg:flex"
    >
      <span className="text-[10px] font-semibold tracking-[0.3em] text-ink/70 uppercase">
        Scroll
      </span>
      <span className="flex h-9 w-5 justify-center rounded-full border-2 border-ink/40 pt-1.5">
        <motion.span
          className="block h-1.5 w-1 rounded-full bg-accent"
          animate={reducedMotion ? undefined : { y: [0, 12, 0], opacity: [1, 0.2, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        />
      </span>
    </div>
  );
}
