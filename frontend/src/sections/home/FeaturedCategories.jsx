"use client";
import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/ui/Container";
import { getCategoryFallbackImage, resolveImage } from "@/lib/images";

const HERO_CATEGORY_IMAGES = {
  women: "/hero/cat-women.webp",
  men: "/hero/cat-men.webp",
  kids: "/hero/cat-kids.webp",
  accessories: "/hero/cat-accessories.webp",
};

function resolveHeroCategoryImage(slugOrName, idx) {
  const key = String(slugOrName ?? "").trim().toLowerCase();
  for (const [categoryKey, src] of Object.entries(HERO_CATEGORY_IMAGES)) {
    if (key.includes(categoryKey)) return src;
  }
  const ordered = Object.values(HERO_CATEGORY_IMAGES);
  return ordered[idx % ordered.length];
}

const FALLBACK_CATEGORIES = [
  {
    id: "women",
    name: "Women",
    countLabel: "Refined & Modern",
    slug: "women",
    description: "Flowing dresses, artisanal kurtis, crisp poplin shirts, and tailored jackets.",
    tag: "Women's Collection",
    image: "/hero/cat-women.webp",
    fallbackImage: getCategoryFallbackImage("women", 1),
  },
  {
    id: "men",
    name: "Men",
    countLabel: "Essential & Tailored",
    slug: "men",
    description: "Tailored oxford shirts, utility jackets, slim denim, and organic cotton tees.",
    tag: "Men's Collection",
    image: "/hero/cat-men.webp",
    fallbackImage: getCategoryFallbackImage("men", 0),
  },
  {
    id: "kids",
    name: "Kids",
    countLabel: "Playful & Durable",
    slug: "kids",
    description: "Soft cotton tees, all-weather bombers, festive sets, and everyday layers.",
    tag: "Kids' Collection",
    image: "/hero/cat-kids.webp",
    fallbackImage: getCategoryFallbackImage("kids", 2),
  },
  {
    id: "accessories",
    name: "Accessories",
    countLabel: "Finishing Touches",
    slug: "accessories",
    description: "Handcrafted leather belts, canvas totes, structured caps, and everyday accents.",
    tag: "Accessories Edit",
    image: "/hero/cat-accessories.webp",
    fallbackImage: getCategoryFallbackImage("accessories", 3),
  },
];

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.05 },
  },
};

const cardReveal = {
  hidden: { opacity: 0, y: 24, filter: "blur(5px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring", duration: 0.65, bounce: 0 },
  },
};

function CategoryCard({ cat }) {
  const [failedSrc, setFailedSrc] = useState("");
  const activeSrc = failedSrc === cat.image ? cat.fallbackImage : cat.image;
  const isRemoteOrData = /^https?:\/\/|^data:/i.test(activeSrc);

  return (
    <motion.div variants={cardReveal}>
      <Link
        href={`/shop?category=${encodeURIComponent(cat.slug)}`}
        className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl border border-line/80 bg-surface p-5 shadow-[0_12px_32px_-18px_rgb(36_36_32/0.28)] ring-1 ring-white/10 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:border-accent/40 hover:shadow-[0_26px_54px_-20px_rgb(36_36_32/0.38)] sm:min-h-[360px] sm:p-6 lg:min-h-[400px] lg:p-7"
      >
        <div className="absolute inset-0">
          <Image
            src={activeSrc}
            alt={cat.name}
            fill
            unoptimized={isRemoteOrData}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            onError={() => setFailedSrc(cat.image)}
            className="object-cover object-[50%_20%] transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal/95 via-charcoal/45 to-charcoal/15 transition-opacity duration-300 group-hover:opacity-90" />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-3">
          <span className="rounded-full border border-white/25 bg-charcoal/45 px-3.5 py-1 text-[11px] font-semibold tracking-[0.08em] text-white uppercase shadow-2xs backdrop-blur-md">
            {cat.tag}
          </span>
          <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-xs">
            {cat.countLabel}
          </span>
        </div>

        <div className="relative z-10 rounded-xl border border-white/12 bg-charcoal/30 p-4 backdrop-blur-xs transition-colors duration-300 group-hover:border-white/25 group-hover:bg-charcoal/45">
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 truncate text-xl font-bold tracking-tight text-white transition-colors group-hover:text-cream sm:text-2xl">
              {cat.name}
            </h3>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white backdrop-blur-md transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:border-white group-hover:bg-white group-hover:text-charcoal">
              <ArrowUpRight className="size-4" />
            </div>
          </div>
          <p className="mt-2 line-clamp-2 text-body text-white/80">{cat.description}</p>
          <span className="mt-3 inline-flex items-center gap-1.5 text-label-sm font-semibold text-highlight-surface transition-colors group-hover:text-white">
            <span>Shop now</span>
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

export function FeaturedCategories({ categories }) {
  const items =
    Array.isArray(categories) && categories.length > 0
      ? categories.slice(0, 4).map((cat, idx) => {
          const fallbackImage = getCategoryFallbackImage(cat.slug || cat.name, idx);
          const heroImage = resolveHeroCategoryImage(cat.slug || cat.name, idx);
          const resolvedImage = resolveImage(cat.image);
          const count = Number(cat.productCount ?? 0);
          return {
            id: cat._id || cat.slug || idx,
            name: cat.name,
            slug: cat.slug,
            description:
              cat.description || `Explore our curated ${cat.name.toLowerCase()} collection.`,
            tag: cat.children?.length ? `${cat.children.length} collections` : "Curated Edit",
            countLabel: count > 0 ? `${count} ${count === 1 ? "piece" : "pieces"}` : "In Season",
            image: heroImage || resolvedImage || fallbackImage,
            fallbackImage,
          };
        })
      : FALLBACK_CATEGORIES;

  return (
    <section className="border-b border-line bg-page py-16 lg:py-24">
      <Container>
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-label-sm font-semibold tracking-[0.18em] text-accent uppercase">
              Curated Wardrobe
            </p>
            <h2 className="mt-2 text-h2 font-bold tracking-tight text-ink">Shop by Category</h2>
          </div>
          <Link
            href="/shop"
            className="group flex items-center gap-1.5 text-label-md font-semibold text-accent transition-colors hover:text-ink"
          >
            Explore all categories
            <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6"
        >
          {items.map((cat) => (
            <CategoryCard key={cat.id} cat={cat} />
          ))}
        </motion.div>
      </Container>
    </section>
  );
}
