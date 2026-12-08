"use client";
import Link from "next/link";
import { Heart, ShoppingBag, Star } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/IconButton";
import { API_BASE } from "@/lib/api";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { triggerFlyToCart } from "@/components/ui/FlyToCart";
import { useShop } from "@/lib/shop";
/** Resolve backend upload paths (and leave external / data URLs untouched). */
export function resolveImage(value) {
  const image = (value ?? "").trim();
  if (!image) return "";
  if (image.startsWith("/uploads/")) {
    return `${API_BASE.replace(/\/api\/v1\/?$/, "")}${image}`;
  }
  return image;
}
export function productPrice(product) {
  return Number(product.discountedPrice ?? 0) > 0
    ? Number(product.discountedPrice)
    : Number(product.regularPrice ?? 0);
}
export function productStock(product) {
  if (product.hasVariants && product.variants?.length) {
    return product.variants
      .filter((variant) => variant.isEnabled !== false)
      .reduce((sum, variant) => sum + Number(variant.stock ?? 0), 0);
  }
  return Number(product.stock ?? 0);
}
const GRADIENTS = [
  "from-accent-soft via-section to-highlight-soft",
  "from-section via-accent-soft to-surface",
  "from-highlight-soft via-section to-accent-soft",
  "from-accent-soft via-surface to-section",
];
export function ProductPlaceholder({ name, className }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
  const index = (name.charCodeAt(0) || 0) % GRADIENTS.length;
  const gradient = GRADIENTS[index] ?? GRADIENTS[0];
  return (
    <div
      className={cn(
        "absolute inset-0 flex items-center justify-center bg-gradient-to-br",
        gradient,
        className,
      )}
      aria-hidden="true"
    >
      <span className="text-4xl font-medium tracking-tight text-ink/30">{initials || "LL"}</span>
    </div>
  );
}
export function ProductCard({ product, className, layout = "grid" }) {
  const isList = layout === "list";
  const { addToCart, addToWishlist, removeFromWishlist, wishlist } = useShop();
  const [imageFailed, setImageFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const image = resolveImage(product.images?.[0]);
  const effectivePrice = productPrice(product);
  const onSale = effectivePrice < Number(product.regularPrice ?? 0);
  const inWishlist = wishlist.some(
    (item) =>
      String(typeof item.productId === "string" ? item.productId : item.productId?._id) ===
      product._id,
  );
  const stock = productStock(product);
  const firstVariant =
    product.variants?.find(
      (variant) => variant.isEnabled !== false && Number(variant.stock ?? 0) > 0,
    ) ?? product.variants?.find((variant) => variant.isEnabled !== false);
  const rating = Number(product.ratingAverage ?? 0);
  const handleQuickAdd = async (event) => {
    const sourceEl = event?.currentTarget;
    setAdding(true);
    try {
      await addToCart({
        productId: product._id,
        variantSku: firstVariant?.sku ?? "",
        size: firstVariant?.size ?? "",
        color: firstVariant?.color ?? "",
        quantity: 1,
      });
      triggerFlyToCart({
        sourceEl,
        imageSrc: image || "",
      });
    } catch {
      // addToCart already reports the error via toast.
    } finally {
      setAdding(false);
    }
  };
  const handleWishlist = () => {
    if (inWishlist) {
      void removeFromWishlist(product._id);
      return;
    }
    void addToWishlist(product._id);
  };
  return (
    <article
      className={cn(
        "group flex h-full overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-sm transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-accent/25 hover:shadow-float focus-within:ring-2 focus-within:ring-accent/20",
        isList ? "flex-row" : "flex-col",
        className,
      )}
    >
      <div
        className={cn(
          "relative w-full shrink-0 overflow-hidden bg-section",
          isList ? "aspect-square w-36 sm:w-48" : "aspect-4/5",
        )}
      >
        {image && !imageFailed ? (
          // Backend images can be data URLs or absolute URLs; next/image would need remote config.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.name}
            onError={() => setImageFailed(true)}
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
          />
        ) : (
          <ProductPlaceholder name={product.name} />
        )}

        <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
          {onSale ? <Badge variant="sale">Sale</Badge> : null}
          {product.isNewArrival ? <Badge variant="new">New</Badge> : null}
          {product.isBestSeller ? <Badge variant="default">Best seller</Badge> : null}
        </div>

        <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
          <IconButton
            aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={inWishlist}
            variant="outline"
            size="sm"
            className={cn(
              "bg-surface/95 shadow-sm backdrop-blur-xs transition-transform duration-200 hover:scale-105",
              inWishlist ? "text-danger" : "hover:border-danger hover:text-danger",
            )}
            onClick={handleWishlist}
          >
            <Heart aria-hidden="true" className={cn("size-4", inWishlist && "fill-current")} />
          </IconButton>
        </div>

        <Link
          href={`/product/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="absolute inset-0 z-0"
        />
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <Link
          href={`/product/${product.slug}`}
          className="line-clamp-2 text-label-md font-medium text-ink transition-colors hover:text-accent"
        >
          {product.name}
        </Link>

        {isList && product.shortDescription ? (
          <p className="mt-1 line-clamp-2 text-body-sm text-muted">{product.shortDescription}</p>
        ) : null}

        <div
          className="mt-2 flex items-center gap-1.5 text-body-sm text-muted"
          aria-label={`Rated ${rating.toFixed(1)} out of 5`}
        >
          <span className="flex items-center gap-0.5 text-highlight">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                aria-hidden="true"
                className={cn("size-3", star <= Math.round(rating) && "fill-current")}
              />
            ))}
          </span>
          <span>{rating > 0 ? rating.toFixed(1) : "New"}</span>
          {Number(product.reviewCount ?? 0) > 0 ? (
            <span className="text-subtle">({product.reviewCount})</span>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-3">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-label-lg font-semibold text-ink">{money(effectivePrice)}</span>
            {onSale ? (
              <span className="text-body-sm text-subtle line-through">
                {money(product.regularPrice)}
              </span>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          disabled={stock <= 0 || adding}
          onClick={(event) => void handleQuickAdd(event)}
          aria-label={
            stock <= 0 ? `${product.name} is out of stock` : `Add ${product.name} to cart`
          }
          className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-inverse px-3 text-label-sm font-semibold text-on-inverse shadow-xs transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-accent hover:shadow-sm active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ShoppingBag aria-hidden="true" className="size-4 shrink-0" />
          <span>{stock <= 0 ? "Out of stock" : adding ? "Adding…" : "Quick add"}</span>
        </button>
      </div>
    </article>
  );
}
