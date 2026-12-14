"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils/cn";

const EASE = [0.22, 1, 0.36, 1];

const HERO_CATEGORIES = [
  {
    id: "women",
    label: "Women",
    href: "/shop?category=women",
    image: "/hero/cat-women.webp",
    alt: "Shop Women collection",
    objectPosition: "object-top",
  },
  {
    id: "men",
    label: "Men",
    href: "/shop?category=men",
    image: "/hero/cat-men.webp",
    alt: "Shop Men collection",
    objectPosition: "object-top",
  },
  {
    id: "kids",
    label: "Kids",
    href: "/shop?category=kids",
    image: "/hero/cat-kids.webp",
    alt: "Shop Kids collection",
    objectPosition: "object-top",
  },
  {
    id: "accessories",
    label: "Accessories",
    href: "/shop?category=accessories",
    image: "/hero/cat-accessories.webp",
    alt: "Shop Accessories collection",
    objectPosition: "object-center",
  },
];

export function CategoryCards({ className }) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <nav
      aria-label="Featured collections by category"
      className={cn(
        "grid w-full grid-cols-2 gap-3 sm:grid-cols-4 lg:flex lg:w-44 lg:shrink-0 lg:flex-col xl:w-48",
        className,
      )}
    >
      {HERO_CATEGORIES.map((category, index) => (
        <motion.div
          key={category.id}
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: reducedMotion ? 0 : 0.55,
            delay: reducedMotion ? 0 : 0.45 + index * 0.08,
            ease: EASE,
          }}
        >
          <Link
            href={category.href}
            className="group relative block aspect-[7/4] w-full overflow-hidden rounded-2xl border border-white/80 bg-section shadow-sm ring-1 ring-charcoal/10 transition-all duration-300 hover:-translate-y-1 hover:border-white hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:h-24"
          >
            <Image
              src={category.image}
              alt={category.alt}
              fill
              sizes="(min-width: 1024px) 192px, 45vw"
              quality={85}
              className={cn(
                "object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105",
                category.objectPosition,
              )}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
            />
            <span className="absolute right-2.5 bottom-2.5 left-3 flex items-center justify-between gap-1.5 text-label-sm font-semibold tracking-wide text-white">
              <span>{category.label}</span>
              <span className="flex size-6 items-center justify-center rounded-full bg-accent text-on-accent shadow-xs transition-colors duration-300 group-hover:bg-accent-hover">
                <ArrowRight
                  aria-hidden="true"
                  className="size-3 transition-transform duration-300 group-hover:-rotate-45"
                />
              </span>
            </span>
          </Link>
        </motion.div>
      ))}
    </nav>
  );
}
