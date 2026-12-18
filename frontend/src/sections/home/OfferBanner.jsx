"use client";

import { ArrowRight, Check, Copy, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/ui/Container";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const PROMO_CODE = "FIRST30";

export function OfferBanner({ title, description } = {}) {
  const reducedMotion = usePrefersReducedMotion();
  const [copied, setCopied] = useState(false);

  const heading = String(title ?? "").trim() || "Flat 30% Off on New Season";
  const bodyText =
    String(description ?? "").trim() ||
    "Refresh your wardrobe across Men, Women, Kids & Accessories with instant savings at checkout.";

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(PROMO_CODE).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      aria-label="New season special offer"
      className="relative overflow-hidden border-b border-line bg-accent py-16 text-on-accent md:py-24"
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
          className="relative z-10 grid items-center gap-10 lg:grid-cols-[1.3fr_0.7fr]"
        >
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-label-sm font-semibold tracking-widest text-on-accent uppercase backdrop-blur-xs">
              <Sparkles aria-hidden="true" className="size-3.5 text-highlight-surface" />
              Welcome Privilege
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-on-accent md:text-4xl lg:text-[42px]">
              {heading}
            </h2>
            <p className="mt-3 max-w-xl text-body-lg text-on-accent/90">{bodyText}</p>

            <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <button
                type="button"
                onClick={handleCopy}
                aria-label={`Copy promo code ${PROMO_CODE}`}
                className="group inline-flex items-center justify-center gap-2.5 rounded-full border border-dashed border-white/60 bg-white/12 px-5 py-3 text-label-md font-bold tracking-[0.14em] text-on-accent uppercase backdrop-blur-xs transition-all duration-300 hover:bg-white/20"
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
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-highlight-surface px-7 py-3.5 text-label-md font-bold text-charcoal shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:brightness-105"
              >
                <span>Claim 30% Off</span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                />
              </Link>
            </div>
          </div>

          <div className="relative mx-auto aspect-[16/15] w-full max-w-[360px] overflow-hidden rounded-2xl border border-white/25 bg-white/10 shadow-xl lg:ml-auto">
            <Image
              src="/hero/hero-2-centered.webp"
              alt="Couple dressed in new season Loom & Line terracotta and cream linen outfits"
              fill
              sizes="(min-width: 1024px) 360px, 90vw"
              className="object-cover object-center"
            />
          </div>
        </motion.div>
      </Container>
    </section>
  );
}
