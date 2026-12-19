"use client";
import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductCard, ProductCardSkeleton } from "@/components/product/ProductCard";
import { Container } from "@/components/ui/Container";
import { NEW_ARRIVAL_FALLBACK_PRODUCTS } from "@/data/catalog";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { apiGet } from "@/lib/api";

export function NewArrivals({ products: initialProducts }) {
  const reducedMotion = usePrefersReducedMotion();
  const [products, setProducts] = useState(initialProducts ?? []);
  const [loading, setLoading] = useState(!initialProducts?.length);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        if (initialProducts?.length) {
          setProducts(initialProducts);
          setLoading(false);
          return;
        }
        try {
          const data = await apiGet("/home");
          if (!cancelled) setProducts(data.newArrivals ?? []);
        } catch {
          if (!cancelled) setProducts([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [initialProducts]);
  const displayProducts = products.length > 0 ? products : NEW_ARRIVAL_FALLBACK_PRODUCTS;

  return (
    <section className="border-b border-line bg-section py-16 md:py-24">
      <Container>
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: reducedMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
        >
          <div>
            <p className="text-label-sm font-semibold tracking-widest text-accent uppercase">
              Fresh Off The Rack
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink md:text-4xl lg:text-[42px]">
              New Arrivals
            </h2>
          </div>
          <Link
            href="/shop?sort=latest"
            className="group flex items-center gap-1.5 text-label-md font-semibold text-accent transition-all duration-300 hover:text-ink"
          >
            View all new in
            <ArrowRight
              aria-hidden="true"
              className="size-4 transition-transform duration-300 group-hover:translate-x-1"
            />
          </Link>
        </motion.div>

        <div className="mt-10">
          {loading ? (
            <div
              className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4"
              aria-busy="true"
            >
              {[0, 1, 2, 3].map((index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          ) : (
            <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:none] sm:gap-5 [&::-webkit-scrollbar]:hidden">
              {displayProducts.slice(0, 12).map((product) => (
                <div
                  key={product._id}
                  className="w-[78vw] shrink-0 snap-start sm:w-[46vw] md:w-[36vw] lg:w-[300px] xl:w-[310px]"
                >
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
