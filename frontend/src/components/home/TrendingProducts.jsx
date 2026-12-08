"use client";

import { ArrowRight, Heart, ShoppingBag } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import {
  ProductPlaceholder,
  productPrice,
  productStock,
  resolveImage,
} from "@/components/product/ProductCard";
import { Container } from "@/components/ui/Container";
import { triggerFlyToCart } from "@/components/ui/FlyToCart";
import { money } from "@/lib/format";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useShop } from "@/lib/shop";
import { cn } from "@/lib/utils/cn";

const EASE = [0.22, 1, 0.36, 1];

function TrendingProductCard({ product, index, reducedMotion }) {
  const { addToCart, addToWishlist, removeFromWishlist, wishlist } = useShop();
  const [imageFailed, setImageFailed] = useState(false);
  const [adding, setAdding] = useState(false);

  const image = resolveImage(product.images?.[0]);
  const effectivePrice = productPrice(product);
  const regularPrice = Number(product.regularPrice ?? 0);
  const onSale = effectivePrice > 0 && effectivePrice < regularPrice;
  const stock = productStock(product);

  const inWishlist = wishlist.some(
    (item) =>
      String(typeof item.productId === "string" ? item.productId : item.productId?._id) ===
      product._id,
  );

  const firstVariant =
    product.variants?.find(
      (variant) => variant.isEnabled !== false && Number(variant.stock ?? 0) > 0,
    ) ?? product.variants?.find((variant) => variant.isEnabled !== false);

  const handleQuickAdd = async (event) => {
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
        sourceEl: event?.currentTarget,
        imageSrc: image,
      });
    } catch {
      // addToCart already displays feedback via toast.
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
    <motion.article
      initial={reducedMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{
        duration: reducedMotion ? 0 : 0.6,
        delay: reducedMotion ? 0 : (index % 4) * 0.08,
        ease: EASE,
      }}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-[border-color,box-shadow] duration-300 hover:border-line-strong hover:shadow-float"
    >
      <div className="relative aspect-4/5 w-full shrink-0 overflow-hidden bg-section">
        {image && !imageFailed ? (
          // Backend product images may use dynamic upload paths or extensionless public assets.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.name}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="size-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
          />
        ) : (
          <ProductPlaceholder name={product.name} />
        )}

        <Link
          href={`/product/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="absolute inset-0 z-0"
        />

        {/* Wishlist Heart */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={
            inWishlist
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          aria-pressed={inWishlist}
          className={cn(
            "absolute top-2.5 right-2.5 z-10 inline-flex size-8 items-center justify-center rounded-full border border-line bg-surface/90 shadow-xs backdrop-blur-xs transition-colors sm:top-3 sm:right-3 sm:size-9",
            inWishlist ? "text-danger" : "text-ink hover:border-danger hover:text-danger",
          )}
        >
          <Heart aria-hidden="true" className={cn("size-4", inWishlist && "fill-current")} />
        </button>

        {/* Quick Add: always visible on mobile (<768px), slides up on hover/focus on desktop */}
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:translate-y-4 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100">
          <button
            type="button"
            disabled={stock <= 0 || adding}
            onClick={(event) => void handleQuickAdd(event)}
            aria-label={stock <= 0 ? `${product.name} is out of stock` : `Quick add ${product.name}`}
            className="pointer-events-auto inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full bg-inverse px-3 py-2 text-label-sm font-semibold text-on-inverse shadow-md transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShoppingBag aria-hidden="true" className="size-3.5 shrink-0" />
            <span>{stock <= 0 ? "Out of stock" : adding ? "Adding..." : "Quick Add"}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 p-3 sm:p-4">
        <Link
          href={`/product/${product.slug}`}
          className="line-clamp-2 text-label-md font-medium text-ink transition-colors hover:text-accent"
        >
          {product.name}
        </Link>

        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-label-lg font-semibold text-ink">{money(effectivePrice)}</span>
          {onSale ? (
            <span className="text-body-sm text-subtle line-through">{money(regularPrice)}</span>
          ) : null}
        </div>
      </div>
    </motion.article>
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
          <h2
            id="trending-now-heading"
            className="font-display text-h2 font-medium tracking-tight text-ink"
          >
            Trending Now
          </h2>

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
            ? [0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  aria-hidden="true"
                  className="aspect-4/5 animate-pulse rounded-xl border border-line bg-section"
                />
              ))
            : products.slice(0, 8).map((product, index) => (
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
