"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

const HERO_CATEGORIES = [
  {
    id: "women",
    label: "Women",
    href: "/shop?category=women",
    image: "/hero/cat-women.webp",
    alt: "Shop Women collection",
    objectPosition: "object-[72%_20%]",
  },
  {
    id: "men",
    label: "Men",
    href: "/shop?category=men",
    image: "/hero/cat-men.webp",
    alt: "Shop Men collection",
    objectPosition: "object-[72%_20%]",
  },
  {
    id: "kids",
    label: "Kids",
    href: "/shop?category=kids",
    image: "/hero/cat-kids.webp",
    alt: "Shop Kids collection",
    objectPosition: "object-[72%_20%]",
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
  return (
    <nav
      aria-label="Featured collections by category"
      className={cn("hidden shrink-0 flex-col gap-2.5 lg:flex xl:gap-3", className)}
    >
      {HERO_CATEGORIES.map((category) => (
        <Link
          key={category.id}
          href={category.href}
          className="group relative block h-[112px] w-[176px] overflow-hidden rounded-2xl border-2 border-surface bg-section shadow-float transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus xl:h-[124px] xl:w-[200px]"
        >
          <Image
            src={category.image}
            alt={category.alt}
            fill
            sizes="200px"
            quality={80}
            className={cn(
              "object-cover transition-transform duration-500 group-hover:scale-105",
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
              className="size-3.5 transition-transform duration-300 group-hover:translate-x-1"
            />
          </span>
        </Link>
      ))}
    </nav>
  );
}
