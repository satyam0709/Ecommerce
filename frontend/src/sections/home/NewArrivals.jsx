"use client";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Container } from "@/components/ui/Container";
import { apiGet } from "@/lib/api";
export function NewArrivals({ products: initialProducts }) {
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
  return (
    <section className="border-b border-line bg-page py-16 lg:py-24">
      <Container>
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
              Fresh Off The Rack / New Season
            </p>
            <h2 className="mt-2 text-h2 font-medium tracking-tight">New Arrivals &amp; Trending</h2>
          </div>
          <Link
            href="/shop?sort=latest"
            className="group flex items-center gap-1.5 text-label-md font-medium text-accent transition-colors hover:text-ink"
          >
            View all new in
            <ArrowRight
              aria-hidden="true"
              className="size-4 transition-transform group-hover:translate-x-1"
            />
          </Link>
        </div>

        <div className="mt-10">
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
              {[0, 1, 2, 3].map((index) => (
                <div
                  key={index}
                  className="aspect-4/5 animate-pulse rounded-lg border border-line bg-section"
                />
              ))}
            </div>
          ) : (
            <ProductGrid
              products={products}
              title="New arrivals are on their way"
              description="Check back soon for the latest pieces."
            />
          )}
        </div>
      </Container>
    </section>
  );
}
