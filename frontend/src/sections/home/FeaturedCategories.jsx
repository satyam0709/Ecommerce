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
                className="group relative flex min-h-[400px] flex-col justify-between overflow-hidden rounded-2xl border border-line/80 bg-surface p-7 shadow-[0_12px_32px_-18px_rgb(36_36_32/0.28)] ring-1 ring-white/10 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:border-accent/40 hover:shadow-[0_26px_54px_-20px_rgb(36_36_32/0.38)]"
              >
                <div className="absolute inset-0">
                  <Image
                    src={cat.image}
                    alt={cat.name}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.06]"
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
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-h2 font-medium tracking-tight text-white transition-colors group-hover:text-cream">
                      {cat.name}
                    </h3>
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white backdrop-blur-md transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:border-white group-hover:bg-white group-hover:text-charcoal">
                      <ArrowUpRight className="size-4" />
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 text-body text-white/80">{cat.description}</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </section>
  );
}
