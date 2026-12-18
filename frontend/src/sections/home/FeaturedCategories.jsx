"use client";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import AccordionGallery from "@/components/AccordionGallery";
import BlurText from "@/components/BlurText";
import { Container } from "@/components/ui/Container";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { getCategoryFallbackImage, resolveImage } from "@/lib/images";

const HERO_CATEGORY_IMAGES = {
  women: "/hero/cat-women-centered.webp",
  men: "/hero/cat-men-centered.webp",
  kids: "/hero/cat-kids-centered.webp",
  accessories: "/hero/cat-accessories-centered.webp",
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
    image: "/hero/cat-women-centered.webp",
    fallbackImage: getCategoryFallbackImage("women", 1),
  },
  {
    id: "men",
    name: "Men",
    countLabel: "Essential & Tailored",
    slug: "men",
    description: "Tailored oxford shirts, utility jackets, slim denim, and organic cotton tees.",
    tag: "Men's Collection",
    image: "/hero/cat-men-centered.webp",
    fallbackImage: getCategoryFallbackImage("men", 0),
  },
  {
    id: "kids",
    name: "Kids",
    countLabel: "Playful & Durable",
    slug: "kids",
    description: "Soft cotton tees, all-weather bombers, festive sets, and everyday layers.",
    tag: "Kids' Collection",
    image: "/hero/cat-kids-centered.webp",
    fallbackImage: getCategoryFallbackImage("kids", 2),
  },
  {
    id: "accessories",
    name: "Accessories",
    countLabel: "Finishing Touches",
    slug: "accessories",
    description: "Handcrafted leather belts, canvas totes, structured caps, and everyday accents.",
    tag: "Accessories Edit",
    image: "/hero/cat-accessories-centered.webp",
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
    <motion.div variants={cardReveal} className="h-full">
      <Link
        href={`/shop?category=${encodeURIComponent(cat.slug)}`}
        className="group relative flex h-full min-h-[240px] flex-col justify-between overflow-hidden rounded-2xl border border-line/80 bg-surface p-3.5 shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:border-accent/40 hover:shadow-xl sm:min-h-[340px] sm:p-6 lg:min-h-[400px]"
      >
        <div className="absolute inset-0">
          <Image
            src={activeSrc}
            alt={cat.name}
            fill
            unoptimized={isRemoteOrData}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 50vw"
            onError={() => setFailedSrc(cat.image)}
            className="object-cover object-[50%_18%] transition-transform duration-500 ease-out group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent transition-opacity duration-300" />
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
          <span className="truncate rounded-full border border-white/25 bg-black/35 px-2.5 py-0.5 text-[9px] font-semibold tracking-[0.06em] text-white uppercase backdrop-blur-md sm:px-3 sm:py-1 sm:text-[10px]">
            {cat.tag}
          </span>
          <span className="hidden rounded-full border border-white/20 bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs sm:inline-flex">
            {cat.countLabel}
          </span>
        </div>

        <div className="relative z-10 pt-8 sm:pt-10">
          <h3 className="text-lg leading-snug font-bold tracking-tight text-white break-words sm:text-2xl">
            {cat.name}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs text-white/85 sm:mt-1.5 sm:text-body-sm">
            {cat.description}
          </p>
          <span className="mt-2.5 inline-flex items-center gap-1.5 text-label-sm font-semibold text-highlight-surface transition-colors group-hover:text-white sm:mt-3">
            <span>Shop now</span>
            <ArrowRight
              aria-hidden="true"
              className="size-3.5 transition-transform duration-300 group-hover:translate-x-1 sm:size-4"
            />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

export function FeaturedCategories({ categories }) {
  const reducedMotion = usePrefersReducedMotion();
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
  const galleryItems = items.map((cat) => ({
    image: cat.image,
    alt: `${cat.name} collection`,
    label: cat.name,
    link: `/shop?category=${encodeURIComponent(cat.slug)}`,
  }));

  return (
    <section className="border-b border-line bg-page py-16 md:py-24">
      <Container>
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-label-sm font-semibold tracking-widest text-accent uppercase">
              Curated Wardrobe
            </p>
            <h2 className="mt-2">
              <BlurText
                as="span"
                text="Shop by Category"
                className="font-display text-3xl font-bold tracking-tight text-ink md:text-4xl lg:text-[42px]"
                animateBy="words"
                direction="top"
                delay={220}
                stepDuration={0.35}
                trigger="view"
              />
            </h2>
          </div>
          <Link
            href="/shop"
            className="group flex items-center gap-1.5 text-label-md font-semibold text-accent transition-all duration-300 hover:text-ink"
          >
            Explore all categories
            <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        <div className="mt-10 hidden md:block">
          <AccordionGallery
            items={galleryItems}
            defaultIndex={0}
            height={460}
            gap={12}
            radius={20}
            parallax={0.18}
            overlayColor="#1F1B18"
            trigger="hover"
            showLabels
            grayscale={false}
          />
        </div>

        <motion.div
          variants={reducedMotion ? undefined : staggerContainer}
          initial={reducedMotion ? false : "hidden"}
          whileInView={reducedMotion ? undefined : "visible"}
          viewport={{ once: true, amount: 0.15 }}
          className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 md:hidden"
        >
          {items.map((cat) => (
            <CategoryCard key={cat.id} cat={cat} />
          ))}
        </motion.div>
      </Container>
    </section>
  );
}
