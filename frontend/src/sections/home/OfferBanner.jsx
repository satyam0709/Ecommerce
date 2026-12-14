"use client";

import { ArrowRight, Check, Copy, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/ui/Container";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const PROMO_CODE = "FIRST30";

export function OfferBanner() {
  const reducedMotion = usePrefersReducedMotion();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(PROMO_CODE).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      aria-label="First order special offer"
      className="relative overflow-hidden border-b border-line bg-accent py-14 text-on-accent lg:py-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-highlight-surface/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 size-72 rounded-full bg-white/10 blur-3xl"
      />

      <Container>
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: reducedMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center"
        >
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-label-sm font-semibold tracking-[0.18em] text-on-accent uppercase backdrop-blur-xs">
              <Sparkles aria-hidden="true" className="size-3.5 text-highlight-surface" />
              Welcome Privilege
            </span>
            <h2 className="mt-4 text-h1 font-bold tracking-tight text-on-accent">
              Flat 30% OFF on your first order
            </h2>
            <p className="mt-2.5 text-body-lg text-on-accent/90">
              Refresh your wardrobe across Men, Women, Kids &amp; Accessories with instant savings at
              checkout.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={`Copy promo code ${PROMO_CODE}`}
              className="group inline-flex items-center gap-2.5 rounded-full border border-dashed border-white/60 bg-white/12 px-5 py-3 text-label-md font-bold tracking-[0.14em] text-on-accent uppercase backdrop-blur-xs transition-colors hover:bg-white/20"
            >
              <span>{PROMO_CODE}</span>
              {copied ? (
                <Check aria-hidden="true" className="size-4 text-highlight-surface" />
              ) : (
                <Copy aria-hidden="true" className="size-4 opacity-85 group-hover:opacity-100" />
              )}
            </button>

            <Link
              href="/shop?discounted=true"
              className="group inline-flex items-center gap-2 rounded-full bg-highlight-surface px-7 py-3.5 text-label-md font-bold text-charcoal shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105"
            >
              <span>Claim 30% Off</span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
