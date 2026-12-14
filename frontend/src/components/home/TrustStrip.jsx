"use client";

import { motion } from "motion/react";
import { PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils/cn";

const EASE = [0.22, 1, 0.36, 1];

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: "Free Delivery",
    subtitle: "on orders above ₹999",
  },
  {
    icon: PackageCheck,
    title: "Easy Returns",
    subtitle: "within 7 days",
  },
  {
    icon: ShieldCheck,
    title: "Secure Payments",
    subtitle: "100% safe & trusted",
  },
];

export function TrustStrip({ className, tone = "default" }) {
  const reducedMotion = usePrefersReducedMotion();
  const isInverse = tone === "inverse";

  return (
    <div
      aria-label="Store guarantees"
      className={cn("flex flex-wrap items-center gap-x-6 gap-y-4", className)}
    >
      {TRUST_ITEMS.map((item, index) => {
        const Icon = item.icon;
        return (
          <motion.div
            key={item.title}
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reducedMotion ? 0 : 0.5,
              delay: reducedMotion ? 0 : 0.55 + index * 0.08,
              ease: EASE,
            }}
            className="group flex items-center gap-3"
          >
            <span
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110",
                isInverse
                  ? "border border-white/25 bg-white/12 text-white backdrop-blur-md"
                  : "bg-accent-soft text-accent",
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div className="leading-tight">
              <p
                className={cn(
                  "text-label-sm font-semibold",
                  isInverse ? "text-white" : "text-ink",
                )}
              >
                {item.title}
              </p>
              <p
                className={cn(
                  "text-[11px]",
                  isInverse ? "text-white/75" : "text-muted",
                )}
              >
                {item.subtitle}
              </p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
