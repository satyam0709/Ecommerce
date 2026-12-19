"use client";
import { Search as SearchIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ProductCardSkeleton } from "@/components/product/ProductCard";
import { ProductGrid } from "@/components/product/ProductGrid";
import { ButtonLink } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { RAW_GALLERY_BY_SLUG, filterFallbackProducts } from "@/data/catalog";
import { apiGet } from "@/lib/api";
function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const [input, setInput] = useState(query);
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setInput(query);
    });
    return () => {
      active = false;
    };
  }, [query]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = input.trim();
      if (next === query.trim()) return;
      const params = new URLSearchParams(searchParams.toString());
      if (next) {
        params.set("q", next);
      } else {
        params.delete("q");
      }
      const search = params.toString();
      router.replace(search ? `/search?${search}` : "/search", { scroll: false });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [input, query, router, searchParams]);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        setLoading(true);
        try {
          const result = await apiGet(`/search?q=${encodeURIComponent(query)}`);
          if (cancelled) return;
          if (result.products?.length) {
            setData({
              ...result,
              products: result.products.map((item) => ({
                ...item,
                images: RAW_GALLERY_BY_SLUG[item.slug] ?? item.images,
              })),
            });
          } else {
            const fallback = filterFallbackProducts({ search: query, limit: 24 });
            setData({ ...result, products: fallback.items });
          }
        } catch {
          if (!cancelled) {
            const fallback = filterFallbackProducts({ search: query, limit: 24 });
            setData({ products: fallback.items });
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [query]);
  const submit = (event) => {
    event.preventDefault();
    const next = input.trim();
    router.push(next ? `/search?q=${encodeURIComponent(next)}` : "/search");
  };
  const products = data.products ?? [];
  const recent = data.recent ?? [];
  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 space-y-2">
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
            Find your next favourite
          </p>
          <h1 className="text-h1 font-medium tracking-tight">Search the store</h1>
        </div>

        <form onSubmit={submit} className="relative max-w-2xl">
          <SearchIcon
            aria-hidden="true"
            className="absolute top-1/2 left-5 size-5 -translate-y-1/2 text-subtle"
          />
          <Input
            aria-label="Search products"
            autoFocus
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Try a product, SKU, category or brand"
            className="h-14 rounded-full pl-13 text-body-lg"
          />
          <button type="submit" className="sr-only">
            Search
          </button>
        </form>

        {recent.length ? (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-body-sm text-subtle">Recent:</span>
            {recent.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => router.push(`/search?q=${encodeURIComponent(term)}`)}
              >
                <Chip>{term}</Chip>
              </button>
            ))}
          </div>
        ) : null}

        {data.categories?.length || data.brands?.length ? (
          <div className="mt-8 flex flex-wrap gap-3 border-b border-line pb-8">
            {data.categories?.map((category) => (
              <Link
                key={category._id}
                href={`/shop?subcategoryId=${encodeURIComponent(category._id)}`}
                className="rounded-full border border-line bg-surface px-4 py-2 text-label-sm text-ink hover:border-accent hover:text-accent"
              >
                {category.name}
              </Link>
            ))}
            {data.brands?.map((brand) => (
              <Link
                key={brand._id}
                href={`/shop?brandId=${encodeURIComponent(brand._id)}`}
                className="rounded-full border border-line bg-surface px-4 py-2 text-label-sm text-ink hover:border-accent hover:text-accent"
              >
                {brand.name}
              </Link>
            ))}
          </div>
        ) : null}

        <div className="mt-8">
          {loading ? (
            <div
              className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4"
              aria-busy="true"
            >
              {[0, 1, 2, 3].map((index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          ) : products.length ? (
            <>
              <p className="mb-5 text-body text-muted" aria-live="polite">
                {products.length} result{products.length === 1 ? "" : "s"} for &ldquo;{query}&rdquo;
              </p>
              <ProductGrid products={products} />
            </>
          ) : (
            <EmptyState
              title={query ? `No results for “${query}”` : "Start typing to search"}
              description={data.suggestion ?? "Search by product name, SKU, category or brand."}
              action={
                <ButtonLink href="/shop" variant="secondary">
                  Browse all products
                </ButtonLink>
              }
            />
          )}
        </div>
      </Container>
    </div>
  );
}
export default function SearchPage() {
  return (
    <Suspense
      fallback={<div className="py-24 text-center text-body text-muted">Loading search…</div>}
    >
      <SearchContent />
    </Suspense>
  );
}
