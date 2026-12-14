"use client";

import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils/cn";

const MARQUEE_TEXT =
  "FREE DELIVERY • EASY RETURNS • NEW ARRIVALS • SECURE PAYMENTS • FLAT 30% OFF • ";

export function Marquee({ className }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div
      aria-label="Store highlights"
      className={cn(
        "group relative z-20 w-full overflow-hidden border-t border-white/15 bg-accent py-2.5 text-white",
        className,
      )}
    >
      <style>{`
        @keyframes loomMarquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
      `}</style>

      {reducedMotion ? (
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 text-center text-[11px] font-bold tracking-[0.2em] uppercase sm:text-xs">
          <span>FREE DELIVERY</span>
          <span aria-hidden="true">•</span>
          <span>EASY RETURNS</span>
          <span aria-hidden="true">•</span>
          <span>NEW ARRIVALS</span>
          <span aria-hidden="true">•</span>
          <span>SECURE PAYMENTS</span>
          <span aria-hidden="true">•</span>
          <span>FLAT 30% OFF</span>
        </div>
      ) : (
        <div
          className="flex w-max whitespace-nowrap group-hover:[animation-play-state:paused]"
          style={{ animation: "loomMarquee 26s linear infinite" }}
        >
          <span className="pr-2 text-[11px] font-bold tracking-[0.22em] uppercase sm:text-xs">
            {MARQUEE_TEXT.repeat(3)}
          </span>
          <span
            aria-hidden="true"
            className="pr-2 text-[11px] font-bold tracking-[0.22em] uppercase sm:text-xs"
          >
            {MARQUEE_TEXT.repeat(3)}
          </span>
        </div>
      )}
    </div>
  );
}
