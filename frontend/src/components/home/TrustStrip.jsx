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

export function TrustStrip({ className }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div
      aria-label="Store guarantees"
      className={cn(
        "flex items-stretch overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        "divide-x divide-line-strong/70",
        className,
      )}
    >
      {TRUST_ITEMS.map((item, index) => {
        const Icon = item.icon;
        return (
          <motion.div
            key={item.title}
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: reducedMotion ? 0 : 0.55,
              delay: reducedMotion ? 0 : 0.62 + index * 0.08,
              ease: EASE,
            }}
            className={cn(
              "group flex shrink-0 items-center gap-2.5 py-1",
              index === 0 ? "pr-4 sm:pr-5" : "px-4 sm:px-5",
              index === TRUST_ITEMS.length - 1 && "pr-0",
            )}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line-strong/70 bg-surface/80 text-ink transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110">
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <div className="leading-tight">
              <p className="text-label-sm font-semibold text-ink whitespace-nowrap">{item.title}</p>
              <p className="text-[11px] text-muted whitespace-nowrap">{item.subtitle}</p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
