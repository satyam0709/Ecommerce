"use client";
import { Grid2X2, List, SlidersHorizontal } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ProductCardSkeleton } from "@/components/product/ProductCard";
import { ProductFilters } from "@/components/product/ProductFilters";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { FALLBACK_CATEGORIES, RAW_GALLERY_BY_SLUG, filterFallbackProducts } from "@/data/catalog";
import { apiList } from "@/lib/api";
import { cn } from "@/lib/utils/cn";
function findCategory(nodes, slug, depth = 0) {
  for (const node of nodes) {
    if (node.slug === slug || node._id === slug) {
      return { id: node._id, depth };
    }
    const child = findCategory(node.children ?? [], slug, depth + 1);
    if (child) return child;
  }
  return null;
}
function findCategorySlug(nodes, id) {
  if (!id) return "";
  for (const node of nodes) {
    if (node._id === id || node.slug === id) {
      return node.slug || "";
    }
    const childSlug = findCategorySlug(node.children ?? [], id);
    if (childSlug) return childSlug;
  }
  return "";
}
function ShopContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [view, setView] = useState("grid");
  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      apiList("/categories/tree").catch(() => ({ items: [], total: 0, page: 1, totalPages: 1 })),
      apiList("/brands?limit=100").catch(() => ({ items: [], total: 0, page: 1, totalPages: 1 })),
    ]).then(([categoryResult, brandResult]) => {
      if (cancelled) return;
      setCategories(categoryResult.items?.length ? categoryResult.items : FALLBACK_CATEGORIES);
      setBrands(brandResult.items);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        setLoading(true);
        setError("");
        const params = new URLSearchParams();
        for (const key of [
          "categoryId",
          "subcategoryId",
          "brandId",
          "minPrice",
          "maxPrice",
          "size",
          "color",
          "availability",
          "isFeatured",
          "discounted",
          "tag",
        ]) {
          const value = searchParams.get(key);
          if (value) params.set(key, value);
        }
        const sort = searchParams.get("sort");
        if (sort) params.set("sort", sort === "newest" ? "latest" : sort);
        const query = searchParams.get("q") ?? searchParams.get("search");
        if (query) params.set("search", query);
        const categorySlug = searchParams.get("category");
        if (categorySlug && !params.has("categoryId") && !params.has("subcategoryId")) {
          const match = findCategory(categories, categorySlug);
          if (match) {
            // Seed data keeps top-level categories in subcategoryId and leaves in categoryId.
            params.set(match.depth === 0 ? "subcategoryId" : "categoryId", match.id);
          }
        }
        params.set("page", searchParams.get("page") ?? "1");
        params.set("limit", "12");
        try {
          const result = await apiList(`/products?${params.toString()}`);
          if (cancelled) return;
          if (result.items?.length) {
            const hydrated = result.items.map((item) => ({
              ...item,
              images: RAW_GALLERY_BY_SLUG[item.slug] ?? item.images,
            }));
            setProducts(hydrated);
            setPagination({ page: result.page, total: result.total, totalPages: result.totalPages });
          } else {
            const fallbackCategorySlug =
              searchParams.get("category") ||
              findCategorySlug(
                categories.length ? categories : FALLBACK_CATEGORIES,
                searchParams.get("categoryId") ?? searchParams.get("subcategoryId"),
              );
            const fallback = filterFallbackProducts({
              category: fallbackCategorySlug,
              search: searchParams.get("q") ?? searchParams.get("search"),
              sort: searchParams.get("sort"),
              discounted: searchParams.get("discounted"),
              minPrice: searchParams.get("minPrice"),
              maxPrice: searchParams.get("maxPrice"),
              size: searchParams.get("size"),
              color: searchParams.get("color"),
              availability: searchParams.get("availability"),
              page: Number(searchParams.get("page") ?? 1),
              limit: 12,
            });
            setProducts(fallback.items);
            setPagination({
              page: fallback.page,
              total: fallback.total,
              totalPages: fallback.totalPages,
            });
          }
        } catch {
          if (cancelled) return;
          const fallbackCategorySlug =
            searchParams.get("category") ||
            findCategorySlug(
              categories.length ? categories : FALLBACK_CATEGORIES,
              searchParams.get("categoryId") ?? searchParams.get("subcategoryId"),
            );
          const fallback = filterFallbackProducts({
            category: fallbackCategorySlug,
            search: searchParams.get("q") ?? searchParams.get("search"),
            sort: searchParams.get("sort"),
            discounted: searchParams.get("discounted"),
            minPrice: searchParams.get("minPrice"),
            maxPrice: searchParams.get("maxPrice"),
            size: searchParams.get("size"),
            color: searchParams.get("color"),
            availability: searchParams.get("availability"),
            page: Number(searchParams.get("page") ?? 1),
            limit: 12,
          });
          setProducts(fallback.items);
          setPagination({
            page: fallback.page,
            total: fallback.total,
            totalPages: fallback.totalPages,
          });
          setError("");
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [searchParams, categories]);
  const { sizes, colors } = useMemo(() => {
    const sizeSet = new Set();
    const colorSet = new Set();
    for (const product of products) {
      for (const variant of product.variants ?? []) {
        if (variant.size) sizeSet.add(variant.size);
        if (variant.color) colorSet.add(variant.color);
      }
    }
    return { sizes: [...sizeSet], colors: [...colorSet] };
  }, [products]);
  const goToPage = (page) => {
    const params = new URLSearchParams(searchParams.toString());
    if (page <= 1) {
      params.delete("page");
    } else {
      params.set("page", String(page));
    }
    const query = params.toString();
    router.push(query ? `/shop?${query}` : "/shop", { scroll: false });
  };
  const filterPanel = (
    <ProductFilters
      categories={categories}
      brands={brands}
      sizes={sizes.length ? sizes : undefined}
      colors={colors.length ? colors : undefined}
    />
  );
  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 space-y-2">
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">The Collection</p>
          <h1 className="text-h1 font-medium tracking-tight">Shop all garments</h1>
          <p className="max-w-2xl text-body text-muted">
            Explore considered essentials, seasonal layers and everyday favourites.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[14.5rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)]">
          <div className="hidden lg:block">{filterPanel}</div>

          <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <p className="text-body text-muted" aria-live="polite">
                {loading
                  ? "Loading products…"
                  : `${pagination.total} ${pagination.total === 1 ? "product" : "products"}`}
              </p>
              <div className="flex items-center gap-2">
                <div
                  className="flex items-center rounded-full border border-line p-0.5"
                  aria-label="Product layout"
                >
                  <button
                    type="button"
                    aria-label="Grid view"
                    aria-pressed={view === "grid"}
                    onClick={() => setView("grid")}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full transition-colors",
                      view === "grid" ? "bg-inverse text-on-inverse" : "text-muted hover:text-ink",
                    )}
                  >
                    <Grid2X2 aria-hidden="true" className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="List view"
                    aria-pressed={view === "list"}
                    onClick={() => setView("list")}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full transition-colors",
                      view === "list" ? "bg-inverse text-on-inverse" : "text-muted hover:text-ink",
                    )}
                  >
                    <List aria-hidden="true" className="size-4" />
                  </button>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="lg:hidden"
                  aria-expanded={showMobileFilters}
                  onClick={() => setShowMobileFilters((current) => !current)}
                >
                  <SlidersHorizontal aria-hidden="true" className="size-4" />
                  {showMobileFilters ? "Hide filters" : "Show filters"}
                </Button>
              </div>
            </div>

            {showMobileFilters ? <div className="lg:hidden">{filterPanel}</div> : null}

            {error ? (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger/5 p-6 text-body text-danger"
              >
                {error}
              </div>
            ) : null}

            {loading ? (
              <div
                className={cn(
                  view === "list"
                    ? "grid grid-cols-1 gap-4 sm:gap-5"
                    : "grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3",
                )}
                aria-busy="true"
              >
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <ProductCardSkeleton key={index} layout={view} />
                ))}
              </div>
            ) : (
              <ProductGrid
                products={products}
                view={view}
                columns="sidebar"
                title="No matching products"
                description="Try clearing a filter or browsing the full collection."
              />
            )}

            {pagination.totalPages > 1 && !loading ? (
              <nav className="flex items-center justify-center gap-3" aria-label="Product pages">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => goToPage(pagination.page - 1)}
                >
                  Previous
                </Button>
                <span className="text-body text-muted">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => goToPage(pagination.page + 1)}
                >
                  Next
                </Button>
              </nav>
            ) : null}
          </div>
        </div>
      </Container>
    </div>
  );
}
export default function ShopPage() {
  return (
    <Suspense
      fallback={
        <div className={cn("mx-auto w-full max-w-content px-6 py-16 text-body text-muted")}>
          Loading shop…
        </div>
      }
    >
      <ShopContent />
    </Suspense>
  );
}
