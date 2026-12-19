"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import BlurText from "@/components/BlurText";
import { ProductCard, ProductCardSkeleton } from "@/components/product/ProductCard";
import { Container } from "@/components/ui/Container";
import { RAW_GALLERY_BY_SLUG, RAW_STUDIO_PRODUCTS } from "@/data/catalog";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils/cn";

const EASE = [0.22, 1, 0.36, 1];
const CATEGORY_TABS = ["All", "Women", "Men", "Boys", "Girls"];

function TrendingProductCard({ product, index, reducedMotion }) {
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{
        duration: reducedMotion ? 0 : 0.6,
        delay: reducedMotion ? 0 : (index % 4) * 0.08,
        ease: EASE,
      }}
      className="h-full"
    >
      <ProductCard product={product} />
    </motion.div>
  );
}

export function TrendingProducts({ products = [], loading = false }) {
  const reducedMotion = usePrefersReducedMotion();
  const [activeTab, setActiveTab] = useState("All");

  const mergedProducts = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const item of [...products, ...RAW_STUDIO_PRODUCTS]) {
      const key = item?.slug || item?._id;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        ...item,
        images: RAW_GALLERY_BY_SLUG[item.slug] ?? item.images,
      });
    }
    return list;
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (activeTab === "All") {
      return mergedProducts.slice(0, 12);
    }
    const target = activeTab.toLowerCase();
    return mergedProducts.filter((item) => {
      const cat = String(item?.categoryId?.slug || item?.categoryId?.name || "").toLowerCase();
      return cat === target || cat.includes(target);
    });
  }, [activeTab, mergedProducts]);

  return (
    <section
      aria-labelledby="trending-now-heading"
      className="border-b border-line bg-surface py-16 md:py-24"
    >
      <Container>
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: reducedMotion ? 0 : 0.6, ease: EASE }}
          className="flex flex-col justify-between gap-5 md:flex-row md:items-end"
        >
          <div>
            <p className="text-label-sm font-semibold tracking-widest text-accent uppercase">
              Curated Favourites
            </p>
            <h2 id="trending-now-heading" className="mt-2">
              <BlurText
                as="span"
                text="Trending Now"
                className="font-display text-3xl font-bold tracking-tight text-ink md:text-4xl lg:text-[42px]"
                animateBy="words"
                direction="top"
                delay={220}
                stepDuration={0.35}
                trigger="view"
              />
            </h2>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
            <div
              role="tablist"
              aria-label="Filter collection by category"
              className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
            >
              {CATEGORY_TABS.map((tab) => {
                const selected = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-label-sm font-semibold transition-colors duration-200 sm:px-4",
                      selected
                        ? "bg-charcoal text-cream shadow-xs"
                        : "border border-line-strong bg-page text-muted hover:border-charcoal hover:text-ink",
                    )}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <Link
              href={activeTab === "All" ? "/shop?sort=popular" : `/shop?category=${activeTab.toLowerCase()}`}
              className="group inline-flex shrink-0 items-center gap-1.5 text-label-md font-semibold text-accent transition-all duration-300 hover:text-ink"
            >
              <span>View all</span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </motion.div>

        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {loading
            ? [0, 1, 2, 3, 4, 5, 6, 7].map((idx) => <ProductCardSkeleton key={idx} />)
            : filteredProducts.map((product, index) => (
                <TrendingProductCard
                  key={product._id || product.slug}
                  product={product}
                  index={index}
                  reducedMotion={reducedMotion}
                />
              ))}
        </div>
      </Container>
    </section>
  );
}
