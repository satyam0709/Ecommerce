"use client";
import { ArrowRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/ui/Container";
import { money } from "@/lib/format";
import { useSiteSettings } from "@/lib/site-settings";

export function AnnouncementBar() {
  const site = useSiteSettings();
  const [dismissed, setDismissed] = useState(false);
  const threshold = Number(site.freeShippingThreshold ?? 0);

  return (
    <AnimatePresence initial={false}>
      {!dismissed ? (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0, filter: "blur(4px)" }}
          transition={{ type: "spring", duration: 0.4, bounce: 0 }}
          className="relative isolate overflow-hidden border-b border-line bg-highlight-soft text-charcoal"
        >
          {/* Subtle REQ-style background glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-[max(-7rem,calc(50%-52rem))] -z-10 -translate-y-1/2 transform-gpu blur-2xl"
          >
            <div
              style={{
                clipPath:
                  "polygon(74.8% 41.9%, 97.2% 73.2%, 100% 34.9%, 92.5% 0.4%, 87.5% 0%, 75% 28.6%, 58.5% 54.6%, 50.1% 56.8%, 46.9% 44%, 48.3% 17.4%, 24.7% 53.9%, 0% 27.9%, 11.9% 74.2%, 24.9% 54.1%, 68.6% 100%, 74.8% 41.9%)",
              }}
              className="aspect-[577/310] w-[32rem] bg-gradient-to-r from-accent/30 to-highlight/30 opacity-40"
            />
          </div>

          <Container className="relative flex flex-wrap items-center justify-between gap-2 py-1.5 pr-8 text-label-sm">
            <div className="flex items-center gap-2">
              <span className="rounded bg-highlight px-2 py-0.5 text-[11px] font-bold tracking-wider text-white uppercase">
                Free delivery
              </span>
              <span className="font-semibold tracking-wide">
                {threshold > 0
                  ? `On orders over ${money(threshold, site.currency)}`
                  : "On every order"}
              </span>
            </div>

            <div className="flex items-center gap-4">
              {site.announcement ? (
                <span className="font-semibold tracking-wide text-charcoal/80">
                  {site.announcement}
                </span>
              ) : null}
              <Link
                href="/shop"
                className="group hidden items-center gap-1 text-[12px] font-semibold underline underline-offset-2 transition-colors hover:text-highlight md:inline-flex"
              >
                <span>SHOP NOW</span>
                <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss announcement"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-charcoal/60 transition-colors hover:text-charcoal"
            >
              <X className="size-3.5" />
            </button>
          </Container>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
