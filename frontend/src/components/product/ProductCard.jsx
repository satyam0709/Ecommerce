"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { Check, Heart, ShoppingBag, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { triggerFlyToCart } from "@/components/ui/FlyToCart";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { money } from "@/lib/format";
import { getFallbackProductImage, resolveImage } from "@/lib/images";
import { useShop } from "@/lib/shop";
import { cn } from "@/lib/utils/cn";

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

const DEFAULT_SIZES = ["S", "M", "L", "XL"];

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
      <span className="font-display text-4xl font-semibold tracking-tight text-ink/25">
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
        "flex h-full overflow-hidden rounded-2xl border border-line/70 bg-surface",
        isList ? "flex-row gap-4 p-2.5" : "flex-col",
        className,
      )}
    >
      <div
        className={cn(
          "animate-pulse rounded-2xl bg-[#F6EFE7]",
          isList ? "aspect-square w-32 shrink-0 sm:w-44" : "aspect-[3/4] w-full",
        )}
      />
      <div className="flex flex-1 flex-col justify-between p-3">
        <div className="space-y-2">
          <div className="h-4 w-4/5 animate-pulse rounded-md bg-section/80" />
          <div className="flex items-center gap-2">
            <div className="h-4 w-16 animate-pulse rounded-md bg-section/80" />
            <div className="h-3 w-12 animate-pulse rounded-md bg-section/60" />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          <div className="size-3.5 animate-pulse rounded-full bg-section/70" />
          <div className="size-3.5 animate-pulse rounded-full bg-section/70" />
          <div className="size-3.5 animate-pulse rounded-full bg-section/70" />
        </div>
      </div>
    </div>
  );
}

export function ProductCard({ product, className, layout = "grid" }) {
  const isList = layout === "list";
  const reducedMotion = usePrefersReducedMotion();
  const { addToCart, addToWishlist, removeFromWishlist, wishlist } = useShop();
  const [failedSrcs, setFailedSrcs] = useState({});
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [heartPopKey, setHeartPopKey] = useState(0);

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

  const sizeOptions = sizes.length > 0 ? sizes.slice(0, 4) : DEFAULT_SIZES;
  const activeSize = selectedSize || firstVariant?.size || sizeOptions[0] || "";
  const activeColor = selectedColor || firstVariant?.color || colors[0] || "";

  const chosenVariant = !enabledVariants.length
    ? firstVariant
    : (enabledVariants.find(
        (v) =>
          (!activeSize || String(v.size ?? "").trim() === activeSize) &&
          (!activeColor || String(v.color ?? "").trim() === activeColor),
      ) ??
      enabledVariants.find((v) => String(v.size ?? "").trim() === activeSize) ??
      firstVariant);

  const rating = Number(product.ratingAverage ?? 0);
  const reviewCount = Number(product.reviewCount ?? 0);
  const hasReviews = rating > 0 && reviewCount > 0;

  // Single badge top-left: BEST SELLER takes priority, otherwise -XX% discount
  const topBadgeLabel = product.isBestSeller
    ? "BEST SELLER"
    : onSale
      ? `-${discountPct}%`
      : null;

  const handleQuickAdd = async (event) => {
    const sourceEl = event?.currentTarget;
    setAdding(true);
    try {
      await addToCart({
        productId: product._id,
        variantSku: chosenVariant?.sku ?? "",
        size: chosenVariant?.size ?? activeSize ?? "",
        color: chosenVariant?.color ?? activeColor ?? "",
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
    setHeartPopKey((prev) => prev + 1);
    if (inWishlist) {
      void removeFromWishlist(product._id);
      return;
    }
    void addToWishlist(product._id);
  };

  return (
    <article
      className={cn(
        "group relative flex h-full overflow-hidden rounded-2xl border border-line/70 bg-surface shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-within:ring-2 focus-within:ring-accent/30",
        !reducedMotion && "hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(31,27,24,0.22)]",
        isList ? "flex-row gap-3 p-2.5 sm:gap-5 sm:p-3" : "flex-col",
        className,
      )}
    >
      {/* Image Stage */}
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-2xl bg-[#F5EFE6] ring-1 ring-inset ring-black/[0.04]",
          isList ? "aspect-square w-28 sm:w-44" : "aspect-[3/4] w-full",
        )}
      >
        {image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image}
              alt={product.name}
              onError={() => markFailed(image)}
              loading="lazy"
              className={cn(
                "size-full object-cover object-top transition-all duration-500 ease-out",
                secondaryImage
                  ? "group-hover:opacity-0"
                  : !reducedMotion && "group-hover:scale-105",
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
                className="pointer-events-none absolute inset-0 size-full object-cover object-top opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
              />
            ) : null}
          </>
        ) : (
          <ProductPlaceholder name={product.name} />
        )}

        {/* Single Top-Left Badge */}
        {topBadgeLabel ? (
          <span className="pointer-events-none absolute top-2 left-2 z-10 rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase shadow-sm sm:top-2.5 sm:left-2.5 sm:px-3.5 sm:py-1 sm:text-xs">
            {topBadgeLabel}
          </span>
        ) : null}

        {/* Top-Right Wishlist Button */}
        <motion.button
          key={heartPopKey}
          type="button"
          onClick={handleWishlist}
          aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={inWishlist}
          initial={heartPopKey > 0 && !reducedMotion ? { scale: 0.78 } : false}
          animate={{ scale: 1 }}
          whileTap={reducedMotion ? undefined : { scale: 0.85 }}
          transition={{ type: "spring", stiffness: 450, damping: 20 }}
          className="absolute top-2 right-2 z-20 flex size-7.5 items-center justify-center rounded-full bg-white/80 text-ink shadow-xs backdrop-blur-md transition-colors duration-200 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:top-2.5 sm:right-2.5 sm:size-8"
        >
          <Heart
            aria-hidden="true"
            className={cn(
              "size-4 transition-colors duration-200",
              inWishlist ? "fill-accent text-accent" : "text-ink",
            )}
          />
        </motion.button>

        {/* Out of stock overlay */}
        {stock <= 0 ? (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center">
            <span className="rounded-full bg-charcoal/85 px-3 py-1 text-[10px] font-semibold tracking-wider text-white uppercase backdrop-blur-md">
              Sold out
            </span>
          </div>
        ) : (
          <>
            {/* Mobile: always-visible small icon Quick add bottom-right */}
            <button
              type="button"
              disabled={adding}
              onClick={(event) => void handleQuickAdd(event)}
              aria-label={`Quick add ${product.name} to bag`}
              className={cn(
                "absolute right-2.5 bottom-2.5 z-20 flex size-9 items-center justify-center rounded-full shadow-md transition-colors duration-200 disabled:opacity-50 sm:hidden",
                justAdded ? "bg-success text-white" : "bg-inverse text-on-inverse",
              )}
            >
              {justAdded ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                <ShoppingBag aria-hidden="true" className="size-4" />
              )}
            </button>

            {/* Desktop: Slide-up Quick Add panel on hover */}
            {!isList ? (
              <div
                className={cn(
                  "absolute inset-x-0 bottom-0 z-20 hidden bg-gradient-to-t from-charcoal/85 via-charcoal/55 to-transparent p-3 pt-6 sm:block",
                  !reducedMotion &&
                    "translate-y-full transition-transform duration-300 ease-out group-hover:translate-y-0 group-focus-within:translate-y-0",
                  reducedMotion &&
                    "opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100",
                )}
              >
                <div className="mb-2 flex items-center justify-center gap-1.5">
                  {sizeOptions.map((size) => {
                    const isSelected = activeSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={cn(
                          "min-w-7 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors",
                          isSelected
                            ? "bg-white text-charcoal shadow-2xs"
                            : "bg-white/20 text-white backdrop-blur-xs hover:bg-white/35",
                        )}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={adding}
                  onClick={(event) => void handleQuickAdd(event)}
                  aria-label={`Add ${product.name} to cart`}
                  className={cn(
                    "inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-200 disabled:opacity-50",
                    justAdded
                      ? "bg-success text-white"
                      : "bg-inverse text-on-inverse hover:bg-accent hover:text-on-accent",
                  )}
                >
                  {justAdded ? (
                    <>
                      <Check aria-hidden="true" className="size-3.5" />
                      <span>Added to bag</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag aria-hidden="true" className="size-3.5" />
                      <span>{adding ? "Adding…" : "Quick add"}</span>
                    </>
                  )}
                </button>
              </div>
            ) : null}
          </>
        )}

        <Link
          href={`/product/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="absolute inset-0 z-10"
        />
      </div>

      {/* Editorial Info Area */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          {product.categoryId?.name ? (
            <p className="mb-0.5 truncate text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
              {product.categoryId.name}
            </p>
          ) : null}
          <Link
            href={`/product/${product.slug}`}
            className="block truncate text-sm font-medium text-ink transition-colors duration-200 group-hover:text-accent"
          >
            {product.name}
          </Link>

          {/* Price Row */}
          <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
            <span className="text-sm font-bold text-ink tabular-nums">
              {money(effectivePrice)}
            </span>
            {onSale ? (
              <>
                <span className="text-xs text-muted line-through tabular-nums">
                  {money(regularPrice)}
                </span>
                <span className="text-xs font-semibold text-success tabular-nums">
                  {discountPct}% off
                </span>
              </>
            ) : null}
          </div>
        </div>

        {/* Swatches & Optional Rating */}
        {(colors.length > 0 || hasReviews) ? (
          <div className="mt-2.5 flex items-center justify-between gap-2">
            {colors.length > 0 ? (
              <div className="flex items-center gap-2" aria-label={`${colors.length} colours`}>
                {colors.slice(0, 4).map((color) => {
                  const isActive = activeColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      title={color}
                      aria-label={`Select colour ${color}`}
                      aria-pressed={isActive}
                      onClick={() => setSelectedColor(color)}
                      style={{ backgroundColor: resolveSwatchHex(color) ?? "#c9bea9" }}
                      className={cn(
                        "size-4 rounded-full border border-charcoal/25 transition-transform duration-200 hover:scale-110",
                        isActive && "ring-2 ring-accent ring-offset-2 ring-offset-surface",
                      )}
                    />
                  );
                })}
                {colors.length > 4 ? (
                  <span className="text-[11px] font-medium text-muted">+{colors.length - 4}</span>
                ) : null}
              </div>
            ) : (
              <span />
            )}

            {hasReviews ? (
              <div
                className="inline-flex items-center gap-1 text-xs text-muted"
                aria-label={`Rated ${rating.toFixed(1)} out of 5 from ${reviewCount} reviews`}
              >
                <Star aria-hidden="true" className="size-3.5 fill-highlight-surface text-highlight-surface" />
                <span className="font-semibold text-ink tabular-nums">{rating.toFixed(1)}</span>
                <span className="tabular-nums">({reviewCount})</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {isList ? (
          <button
            type="button"
            disabled={stock <= 0 || adding}
            onClick={(event) => void handleQuickAdd(event)}
            className="mt-3 hidden w-fit items-center gap-1.5 rounded-full bg-inverse px-4 py-2 text-xs font-semibold text-on-inverse transition-colors hover:bg-accent hover:text-on-accent disabled:opacity-50 sm:inline-flex"
          >
            <ShoppingBag aria-hidden="true" className="size-3.5" />
            <span>{stock <= 0 ? "Out of stock" : justAdded ? "Added to bag" : "Quick add"}</span>
          </button>
        ) : null}
      </div>
    </article>
  );
}
