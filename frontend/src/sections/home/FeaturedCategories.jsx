"use client";
import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";

const FALLBACK_IMAGES = [
  "/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp",
  "/images/products/women/pexels-arina-dmitrieva-66352626-14440412.jpg",
  "/images/products/girl/frock",
  "/images/products/kid/OIP.webp",
];

const FALLBACK_CATEGORIES = [
  {
    id: "men",
    name: "Men",
    countLabel: "Essential & Tailored",
    slug: "men",
    description: "Tailored oxford shirts, utility jackets, slim denim, and organic cotton tees.",
    tag: "Men's Collection",
    image: FALLBACK_IMAGES[0],
  },
  {
    id: "women",
    name: "Women",
    countLabel: "Refined & Modern",
    slug: "women",
    description: "Flowing dresses, artisanal kurtis, crisp poplin shirts, and tailored jackets.",
    tag: "Women's Collection",
    image: FALLBACK_IMAGES[1],
  },
  {
    id: "girls",
    name: "Girls",
    countLabel: "Playful & Bright",
    slug: "girls",
    description: "Floral frocks, cozy winter jackets, stretch denim, and everyday cotton tees.",
    tag: "Girls' Collection",
    image: FALLBACK_IMAGES[2],
  },
  {
    id: "boys",
    name: "Kids (Boys)",
    countLabel: "Built for Play",
    slug: "boys",
    description: "All-weather bomber jackets, rugged denim jeans, smart shirts, and soft tees.",
    tag: "Boys' Collection",
    image: FALLBACK_IMAGES[3],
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

export function FeaturedCategories({ categories }) {
  const items =
    Array.isArray(categories) && categories.length > 0
      ? categories.slice(0, 3).map((cat, idx) => ({
          id: cat._id || cat.slug || idx,
          name: cat.name,
          slug: cat.slug,
          description:
            cat.description || `Explore our curated ${cat.name.toLowerCase()} collection.`,
          tag: cat.children?.length ? `${cat.children.length} collections` : "Curated Edit",
          countLabel:
            typeof cat.productCount === "number" ? `${cat.productCount} pieces` : "In Season",
          image: cat.image || FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length],
        }))
      : FALLBACK_CATEGORIES;

  return (
    <section className="border-b border-line bg-page py-16 lg:py-24">
      <Container>
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
              Curated Wardrobe
            </p>
            <h2 className="mt-2 text-h2 font-medium tracking-tight">Featured Categories</h2>
          </div>
          <Link
            href="/shop"
            className="group flex items-center gap-1.5 text-label-md font-medium text-accent transition-colors hover:text-ink"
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
          className="mt-10 grid gap-6 md:grid-cols-3"
        >
          {items.map((cat) => (
            <motion.div key={cat.id} variants={cardReveal}>
              <Link
                href={`/shop?category=${encodeURIComponent(cat.slug)}`}
                className="group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-xl border border-line bg-surface p-7 transition-all duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-xl"
              >
                <div className="absolute inset-0">
                  <Image
                    src={cat.image}
                    alt={cat.name}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal/90 via-charcoal/45 to-charcoal/20 transition-opacity duration-300 group-hover:opacity-85" />
                </div>

                <div className="relative z-10 flex items-center justify-between">
                  <span className="rounded-full border border-white/20 bg-charcoal/40 px-3.5 py-1 text-label-sm font-medium text-white backdrop-blur-md">
                    {cat.tag}
                  </span>
                  <span className="text-label-sm font-medium text-white/80">{cat.countLabel}</span>
                </div>

                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-h2 font-medium text-white transition-colors group-hover:text-cream">
                      {cat.name}
                    </h3>
                    <div className="flex size-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition-all duration-300 group-hover:translate-x-1 group-hover:border-white group-hover:bg-white group-hover:text-charcoal">
                      <ArrowUpRight className="size-4" />
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 text-body text-white/75">{cat.description}</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </section>
  );
}
