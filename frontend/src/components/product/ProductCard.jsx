"use client";
import Link from "next/link";
import { Check, Eye, Heart, ShoppingBag, Sparkles, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/IconButton";
import { getFallbackProductImage, resolveImage } from "@/lib/images";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { triggerFlyToCart } from "@/components/ui/FlyToCart";
import { useShop } from "@/lib/shop";

export { resolveImage };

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
  "from-accent-soft via-page to-highlight-soft",
  "from-page via-accent-soft to-surface",
  "from-highlight-soft via-page to-accent-soft",
  "from-accent-soft via-surface to-page",
];

const COLOR_SWATCH_MAP = {
  black: "#1c1c1a",
  charcoal: "#2f2f2b",
  white: "#faf9f6",
  ivory: "#f5f1e8",
  cream: "#f3ede0",
  beige: "#d8cbb8",
  sand: "#cbbba2",
  tan: "#a67c52",
  brown: "#6e4c30",
  olive: "#66705a",
  green: "#3f6a4d",
  sage: "#93a086",
  navy: "#1e2a44",
  indigo: "#364f78",
  blue: "#5b82b0",
  denim: "#517196",
  grey: "#8a8780",
  gray: "#8a8780",
  red: "#b04a43",
  burgundy: "#6a2730",
  maroon: "#6a2730",
  pink: "#d99b9e",
  rose: "#c97a7e",
  yellow: "#d6a84f",
  mustard: "#c4912c",
};

function resolveSwatchHex(name) {
  const normalized = String(name ?? "")
    .trim()
    .toLowerCase();
  if (!normalized) return null;
  if (COLOR_SWATCH_MAP[normalized]) return COLOR_SWATCH_MAP[normalized];
  for (const [key, hex] of Object.entries(COLOR_SWATCH_MAP)) {
    if (normalized.includes(key)) return hex;
  }
  return "#c9bea9";
}

export function ProductPlaceholder({ name = "", className }) {
  const initials = String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
  const index = (String(name).charCodeAt(0) || 0) % GRADIENTS.length;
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
      <span className="font-display text-4xl font-medium tracking-tight text-ink/25">
        {initials || "LL"}
      </span>
    </div>
  );
}

export function ProductCardSkeleton({ layout = "grid", className }) {
  const isList = layout === "list";
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-full overflow-hidden rounded-2xl border border-line/85 bg-surface p-2 shadow-[0_2px_10px_-4px_rgb(36_36_32/0.06)]",
        isList ? "flex-row gap-4" : "flex-col",
        className,
      )}
    >
      <div
        className={cn(
          "animate-pulse rounded-xl bg-section/65",
          isList ? "aspect-square w-36 shrink-0 sm:w-48" : "aspect-4/5 w-full",
        )}
      />
      <div className="flex flex-1 flex-col justify-between px-2 pt-3 pb-2">
        <div className="space-y-2.5">
          <div className="h-2.5 w-16 animate-pulse rounded-full bg-section/70" />
          <div className="h-4 w-4/5 animate-pulse rounded-md bg-section/80" />
          <div className="h-3 w-24 animate-pulse rounded-full bg-section/60" />
        </div>
        <div className="mt-4 space-y-3 border-t border-line/60 pt-3">
          <div className="h-5 w-28 animate-pulse rounded-md bg-section/80" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-section/70" />
        </div>
      </div>
    </div>
  );
}

export function ProductCard({ product, className, layout = "grid" }) {
  const isList = layout === "list";
  const { addToCart, addToWishlist, removeFromWishlist, wishlist } = useShop();
  const [failedSrcs, setFailedSrcs] = useState({});
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const markFailed = (src) => {
    if (!src) return;
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const primaryImage = resolveImage(product.images?.[0]);
  const fallbackImage = useMemo(() => getFallbackProductImage(product), [product]);
  const image =
    primaryImage && !failedSrcs[primaryImage]
      ? primaryImage
      : fallbackImage && !failedSrcs[fallbackImage]
        ? fallbackImage
        : "";
  const secondaryImage = useMemo(() => {
    const second = resolveImage(product.images?.[1]);
    if (second && second !== image && !failedSrcs[second]) return second;
    return "";
  }, [product.images, image, failedSrcs]);

  const effectivePrice = productPrice(product);
  const regularPrice = Number(product.regularPrice ?? 0);
  const onSale = effectivePrice < regularPrice && regularPrice > 0;
  const discountPct = onSale
    ? Math.max(1, Math.round(((regularPrice - effectivePrice) / regularPrice) * 100))
    : 0;
  const savingsAmount = onSale ? regularPrice - effectivePrice : 0;

  const inWishlist = wishlist.some(
    (item) =>
      String(typeof item.productId === "string" ? item.productId : item.productId?._id) ===
      product._id,
  );
  const stock = productStock(product);
  const enabledVariants = useMemo(
    () => (product.variants ?? []).filter((variant) => variant.isEnabled !== false),
    [product.variants],
  );
  const firstVariant =
    enabledVariants.find((variant) => Number(variant.stock ?? 0) > 0) ?? enabledVariants[0];

  const { colors, sizes } = useMemo(() => {
    const colorList = [];
    const sizeList = [];
    for (const variant of enabledVariants) {
      const c = String(variant.color ?? "").trim();
      const s = String(variant.size ?? "").trim();
      if (c && !colorList.includes(c)) colorList.push(c);
      if (s && !sizeList.includes(s)) sizeList.push(s);
    }
    return { colors: colorList, sizes: sizeList };
  }, [enabledVariants]);

  const categoryOrBrand =
    (typeof product.brandId === "object" && product.brandId?.name) ||
    (typeof product.categoryId === "object" && product.categoryId?.name) ||
    (typeof product.subcategoryId === "object" && product.subcategoryId?.name) ||
    "";

  const rating = Number(product.ratingAverage ?? 0);
  const reviewCount = Number(product.reviewCount ?? 0);

  // Clean 2-badge maximum hierarchy so badges never wrap into 2 cluttered rows
  const statusBadge = product.isBestSeller
    ? { label: "Best seller", variant: "bestseller", showSparkle: true }
    : product.isNewArrival
      ? { label: "New", variant: "new", showSparkle: false }
      : null;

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
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1600);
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
        "group relative flex h-full overflow-hidden rounded-2xl border border-line/85 bg-surface p-1.5 shadow-[0_2px_10px_-4px_rgb(36_36_32/0.06),0_18px_38px_-30px_rgb(36_36_32/0.22)] transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:border-accent/35 hover:shadow-[0_10px_26px_-10px_rgb(36_36_32/0.12),0_28px_56px_-28px_rgb(36_36_32/0.3)] focus-within:ring-2 focus-within:ring-accent/25 sm:p-2",
        isList ? "flex-row gap-3 sm:gap-5 sm:p-3" : "flex-col",
        className,
      )}
    >
      {/* Framed Media Stage */}
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-xl border border-line/50 bg-gradient-to-b from-page/95 via-page/60 to-section/45",
          isList ? "aspect-square w-28 sm:w-48" : "aspect-4/5 w-full",
        )}
      >
        {image ? (
          <>
            {/* Backend images can be data URLs or absolute URLs; next/image would need remote config. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image}
              alt={product.name}
              onError={() => markFailed(image)}
              loading="lazy"
              className={cn(
                "size-full object-cover object-[50%_20%] transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]",
                secondaryImage && "group-hover:opacity-0",
              )}
            />
            {secondaryImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={secondaryImage}
                alt=""
                aria-hidden="true"
                onError={() => markFailed(secondaryImage)}
                loading="lazy"
                className="pointer-events-none absolute inset-0 size-full object-cover object-[50%_20%] opacity-0 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05] group-hover:opacity-100"
              />
            ) : null}
          </>
        ) : (
          <ProductPlaceholder name={product.name} />
        )}

        {/* Subtle bottom vignette on hover for contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-charcoal/25 via-charcoal/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />

        {/* Curated Single-Row Status & Discount Badges */}
        <div className="pointer-events-none absolute top-2 left-2 z-10 flex max-w-[calc(100%-3rem)] items-center gap-1 sm:top-2.5 sm:left-2.5 sm:max-w-[calc(100%-3.5rem)] sm:gap-1.5">
          {onSale ? <Badge variant="sale">−{discountPct}%</Badge> : null}
          {statusBadge ? (
            <Badge variant={statusBadge.variant} className="truncate">
              {statusBadge.showSparkle ? (
                <Sparkles aria-hidden="true" className="size-2.5 text-highlight" />
              ) : null}
              <span className="truncate">{statusBadge.label}</span>
            </Badge>
          ) : null}
        </div>

        {/* Floating Quick Actions (Wishlist + Inspect) */}
        <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1.5">
          <IconButton
            aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={inWishlist}
            variant="outline"
            size="sm"
            className={cn(
              "size-8 border-line/75 bg-surface/90 shadow-xs backdrop-blur-md transition-all duration-200 hover:scale-105",
              inWishlist
                ? "border-danger/30 bg-surface text-danger"
                : "text-ink/80 sm:opacity-85 sm:group-hover:opacity-100 hover:border-danger/40 hover:text-danger",
            )}
            onClick={handleWishlist}
          >
            <Heart aria-hidden="true" className={cn("size-3.5", inWishlist && "fill-current")} />
          </IconButton>

          {!isList ? (
            <Link
              href={`/product/${product.slug}`}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden size-8 items-center justify-center rounded-full border border-line/75 bg-surface/90 text-ink/80 opacity-0 shadow-xs backdrop-blur-md transition-all duration-200 group-hover:opacity-100 hover:scale-105 hover:border-accent hover:text-accent sm:inline-flex"
            >
              <Eye className="size-3.5" />
            </Link>
          ) : null}
        </div>

        {/* Low stock / sold-out pill */}
        {stock <= 0 ? (
          <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex justify-center">
            <span className="rounded-full border border-white/15 bg-charcoal/85 px-3 py-1 text-[10px] font-semibold tracking-[0.12em] text-on-inverse uppercase backdrop-blur-md">
              Sold out
            </span>
          </div>
        ) : stock <= 5 ? (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10">
            <span className="inline-flex items-center gap-1 rounded-full border border-warning/25 bg-surface/92 px-2.5 py-0.5 text-[10px] font-semibold text-warning shadow-2xs backdrop-blur-md">
              <span className="size-1.5 rounded-full bg-warning" />
              Only {stock} left
            </span>
          </div>
        ) : sizes.length > 0 && !isList ? (
          <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 hidden translate-y-1 justify-center opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 sm:flex">
            <div className="inline-flex max-w-full items-center gap-1 overflow-hidden rounded-full border border-white/30 bg-surface/90 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-ink shadow-sm backdrop-blur-md">
              {sizes.slice(0, 5).map((size) => (
                <span key={size} className="px-1">
                  {size}
                </span>
              ))}
              {sizes.length > 5 ? <span className="text-subtle">+{sizes.length - 5}</span> : null}
            </div>
          </div>
        ) : null}

        <Link
          href={`/product/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="absolute inset-0 z-0"
        />
      </div>

      {/* Editorial Body */}
      <div
        className={cn(
          "flex flex-1 flex-col justify-between",
          isList ? "py-0.5 pr-1 sm:py-1 sm:pr-2" : "px-1.5 pt-2.5 pb-1 sm:px-2.5 sm:pt-3 sm:pb-1.5",
        )}
      >
        <div>
          {/* Eyebrow + Swatches Row */}
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[10px] font-semibold tracking-[0.14em] text-subtle uppercase">
              {categoryOrBrand || (product.isNewArrival ? "New Season" : "Loom & Line")}
            </span>

            {colors.length > 0 ? (
              <div
                className="flex shrink-0 items-center gap-1"
                aria-label={`${colors.length} colour options`}
              >
                {colors.slice(0, 4).map((color) => (
                  <span
                    key={color}
                    title={color}
                    style={{ backgroundColor: resolveSwatchHex(color) ?? "#c9bea9" }}
                    className="size-2.5 rounded-full ring-1 ring-charcoal/20 ring-offset-1 ring-offset-surface"
                  />
                ))}
                {colors.length > 4 ? (
                  <span className="text-[10px] font-medium text-subtle">+{colors.length - 4}</span>
                ) : null}
              </div>
            ) : null}
          </div>

          <Link
            href={`/product/${product.slug}`}
            className={cn(
              "mt-1 line-clamp-2 text-[13px] font-semibold tracking-[-0.01em] text-ink transition-colors duration-200 group-hover:text-accent sm:text-label-md",
              !isList && "min-h-[2.25rem] sm:min-h-[2.5rem]",
            )}
          >
            {product.name}
          </Link>

          {isList && product.shortDescription ? (
            <p className="mt-1.5 line-clamp-2 text-body-sm text-muted">
              {product.shortDescription}
            </p>
          ) : null}

          {/* Rating / Status Pill Row */}
          <div className="mt-1.5 flex items-center gap-1.5 text-body-sm">
            {rating > 0 ? (
              <div
                className="inline-flex items-center gap-1 text-muted"
                aria-label={`Rated ${rating.toFixed(1)} out of 5`}
              >
                <span className="flex items-center gap-0.5 text-highlight">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      aria-hidden="true"
                      className={cn(
                        "size-3",
                        star <= Math.round(rating) ? "fill-current" : "text-line-strong",
                      )}
                    />
                  ))}
                </span>
                <span className="text-[11px] font-semibold text-ink tabular-nums">
                  {rating.toFixed(1)}
                </span>
                {reviewCount > 0 ? (
                  <span className="text-[11px] text-subtle tabular-nums">({reviewCount})</span>
                ) : null}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-subtle">
                <Star aria-hidden="true" className="size-3 fill-accent/25 text-accent" />
                <span>Fresh arrival</span>
              </span>
            )}
          </div>
        </div>

        {/* Footer: Price Block + Refined Quick Add CTA */}
        <div className="mt-2.5 border-t border-line/70 pt-2.5 sm:mt-3 sm:pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
              <span className="text-label-md font-bold tracking-tight text-ink tabular-nums sm:text-label-lg">
                {money(effectivePrice)}
              </span>
              {onSale ? (
                <span className="text-[11px] text-subtle/85 line-through tabular-nums sm:text-body-sm">
                  {money(regularPrice)}
                </span>
              ) : null}
            </div>
            {onSale && savingsAmount > 0 ? (
              <span className="hidden rounded-md bg-highlight-soft/85 px-1.5 py-0.5 text-[10px] font-semibold text-highlight tabular-nums sm:inline-block">
                Save {money(savingsAmount)}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            disabled={stock <= 0 || adding}
            onClick={(event) => void handleQuickAdd(event)}
            aria-label={
              stock <= 0 ? `${product.name} is out of stock` : `Add ${product.name} to cart`
            }
            className={cn(
              "mt-2.5 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl px-2.5 text-[12px] font-semibold transition-all duration-300 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:mt-3 sm:min-h-10 sm:translate-y-1 sm:gap-2 sm:px-3.5 sm:text-label-sm sm:opacity-90 sm:group-hover:translate-y-0 sm:group-hover:opacity-100",
              justAdded
                ? "border border-success bg-success text-white shadow-xs"
                : "border border-line-strong/80 bg-page/75 text-ink shadow-2xs group-hover:border-inverse group-hover:bg-inverse group-hover:text-on-inverse hover:!border-accent hover:!bg-accent hover:!text-on-accent hover:shadow-sm",
              isList && "sm:w-auto sm:px-5",
            )}
          >
            {justAdded ? (
              <>
                <Check aria-hidden="true" className="size-4 shrink-0" />
                <span>Added to bag</span>
              </>
            ) : (
              <>
                <ShoppingBag aria-hidden="true" className="size-3.5 shrink-0" />
                <span>{stock <= 0 ? "Out of stock" : adding ? "Adding…" : "Quick add"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
