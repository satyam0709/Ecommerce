"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { ProductCard, ProductCardSkeleton } from "@/components/product/ProductCard";
import { Container } from "@/components/ui/Container";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const EASE = [0.22, 1, 0.36, 1];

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

  if (!loading && products.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="trending-now-heading"
      className="border-b border-line bg-page py-14 lg:py-20"
    >
      <Container className="px-5 sm:px-6 lg:px-10">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: reducedMotion ? 0 : 0.6, ease: EASE }}
          className="flex items-end justify-between gap-4"
        >
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
              Curated Favourites
            </p>
            <h2
              id="trending-now-heading"
              className="mt-2 font-display text-h2 font-medium tracking-tight text-ink"
            >
              Trending Now
            </h2>
          </div>

          <Link
            href="/shop?sort=popular"
            className="group inline-flex shrink-0 items-center gap-1.5 text-label-md font-medium text-accent transition-colors hover:text-ink"
          >
            <span>View all</span>
            <ArrowRight
              aria-hidden="true"
              className="size-4 transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        </motion.div>

        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
          {loading
            ? [0, 1, 2, 3].map((idx) => <ProductCardSkeleton key={idx} />)
            : products
                .slice(0, 8)
                .map((product, index) => (
                  <TrendingProductCard
                    key={product._id}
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
