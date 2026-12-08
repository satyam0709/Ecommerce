"use client";
import { PackageSearch } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils/cn";
export function ProductGrid({
  products,
  title = "No products found",
  description = "Try adjusting your filters or exploring the full collection.",
  className,
  emptyAction = true,
  view = "grid",
}) {
  if (!products.length) {
    return (
      <EmptyState
        icon={<PackageSearch aria-hidden="true" className="size-8" />}
        title={title}
        description={description}
        action={
          emptyAction ? (
            <ButtonLink href="/shop" variant="secondary">
              Browse the shop
            </ButtonLink>
          ) : undefined
        }
      />
    );
  }
  return (
    <div
      className={cn(
        view === "list"
          ? "grid grid-cols-1 gap-4 sm:gap-5"
          : "grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4",
        className,
      )}
    >
      {products.map((product) => (
        <ProductCard key={product._id} product={product} layout={view} />
      ))}
    </div>
  );
}
