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
    objectPosition: "object-[72%_top]",
  },
  {
    id: "men",
    label: "Men",
    href: "/shop?category=men",
    image: "/hero/cat-men.webp",
    alt: "Shop Men collection",
    objectPosition: "object-[72%_top]",
  },
  {
    id: "kids",
    label: "Kids",
    href: "/shop?category=kids",
    image: "/hero/cat-kids.webp",
    alt: "Shop Kids collection",
    objectPosition: "object-[72%_top]",
  },
  {
    id: "accessories",
    label: "Accessories",
    href: "/shop?category=accessories",
    image: "/hero/cat-accessories.webp",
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
            className="group relative block aspect-[7/4] h-24 w-40 shrink-0 overflow-hidden rounded-2xl border-2 border-surface/80 bg-section shadow-float transition-[border-color,box-shadow] duration-300 hover:border-surface hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <Image
              src={category.image}
              alt={category.alt}
              fill
              sizes="180px"
              quality={80}
              className={cn(
                "object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.08]",
                category.objectPosition,
              )}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-charcoal/85 via-charcoal/25 to-transparent"
            />
            <span className="absolute right-3 bottom-2.5 left-3.5 flex items-center gap-1.5 text-label-md font-semibold text-surface">
              <span>{category.label}</span>
              <ArrowRight
                aria-hidden="true"
                className="size-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1"
              />
            </span>
          </Link>
        </motion.div>
      ))}
    </nav>
  );
}
