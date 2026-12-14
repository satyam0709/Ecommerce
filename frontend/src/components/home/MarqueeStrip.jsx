"use client";

import LogoLoop from "@/components/LogoLoop";

const BENEFITS = [
  "FREE DELIVERY",
  "EASY RETURNS",
  "NEW ARRIVALS",
  "SECURE PAYMENTS",
  "FLAT 30% OFF",
].map((label, index, labels) => ({
  node: (
    <span className="inline-flex items-center gap-3 text-sm font-semibold tracking-[0.2em] text-white uppercase">
      {label}
      {index < labels.length - 1 ? (
        <span aria-hidden="true" className="text-xs text-white/75">
          •
        </span>
      ) : null}
    </span>
  ),
  title: label,
  ariaLabel: label,
}));

export function MarqueeStrip() {
  return (
    <div className="w-full max-w-full overflow-hidden bg-[#B5472B] py-3 text-white">
      <LogoLoop
        logos={BENEFITS}
        speed={80}
        direction="left"
        gap={48}
        hoverSpeed={20}
        fadeOut
        fadeOutWidth={0.08}
        logoHeight={14}
        ariaLabel="Store benefits"
        className="text-sm font-semibold tracking-[0.2em] text-white"
      />
    </div>
  );
}
