"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils/cn";

const EASE = [0.22, 1, 0.36, 1];

const HERO_CATEGORIES = [
  {
    id: "women",
    label: "Women",
    href: "/shop?category=women",
    video: "/women_small_card.mp4",
    poster: "/hero/cat-women.webp",
    alt: "Shop Women collection",
    objectPosition: "object-[72%_top]",
  },
  {
    id: "men",
    label: "Men",
    href: "/shop?category=men",
    video: "/men_small_card.mp4",
    poster: "/hero/cat-men.webp",
    alt: "Shop Men collection",
    objectPosition: "object-[72%_top]",
  },
  {
    id: "kids",
    label: "Kids",
    href: "/shop?category=kids",
    video: "/kids_small_card.mp4",
    poster: "/hero/cat-kids.webp",
    alt: "Shop Kids collection",
    objectPosition: "object-[72%_top]",
  },
  {
    id: "accessories",
    label: "Accessories",
    href: "/shop?category=accessories",
    video: "/accessories_small_card.mp4",
    poster: "/hero/cat-accessories.webp",
    alt: "Shop Accessories collection",
    objectPosition: "object-[65%_center]",
  },
];

export function CategoryCards({ className }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <nav
      aria-label="Featured collections by category"
      className={cn(
        "hidden shrink-0 flex-col gap-2.5 lg:flex lg:translate-x-4 xl:translate-x-6 2xl:translate-x-28",
        className,
      )}
    >
      {HERO_CATEGORIES.map((category, index) => (
        <motion.div
          key={category.id}
          initial={reducedMotion ? false : { opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          whileHover={reducedMotion ? undefined : { y: -4 }}
          transition={{
            opacity: {
              duration: reducedMotion ? 0 : 0.65,
              delay: reducedMotion ? 0 : 0.5 + index * 0.1,
              ease: EASE,
            },
            x: {
              duration: reducedMotion ? 0 : 0.65,
              delay: reducedMotion ? 0 : 0.5 + index * 0.1,
              ease: EASE,
            },
            y: { duration: 0.25, ease: EASE },
          }}
        >
          <Link
            href={category.href}
            className="group relative block aspect-[7/4] h-24 w-44 shrink-0 overflow-hidden rounded-2xl border border-white/80 bg-section shadow-sm ring-1 ring-charcoal/10 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-white hover:shadow-float focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <video
              autoPlay={!reducedMotion}
              loop
              muted
              playsInline
              preload="metadata"
              poster={category.poster}
              aria-label={category.alt}
              className={cn(
                "absolute inset-0 size-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110",
                category.objectPosition,
              )}
            >
              <source src={category.video} type="video/mp4" />
            </video>
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-charcoal/20 to-transparent transition-opacity duration-300 group-hover:opacity-95"
            />
            <span className="absolute right-2.5 bottom-2.5 left-3 flex items-center justify-between gap-1.5 text-label-sm font-semibold tracking-wide text-white">
              <span>{category.label}</span>
              <span className="flex size-6 items-center justify-center rounded-full bg-accent text-on-accent shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:bg-accent-hover">
                <ArrowRight aria-hidden="true" className="size-3" />
              </span>
            </span>
          </Link>
        </motion.div>
      ))}
    </nav>
  );
}
