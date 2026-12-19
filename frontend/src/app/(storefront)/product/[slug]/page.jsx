"use client";
import { Heart, ImagePlus, Minus, Plus, ShoppingBag, Star, ZoomIn } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { productPrice, ProductPlaceholder } from "@/components/product/ProductCard";
import { getFallbackProductImage, resolveImage } from "@/lib/images";
import { ProductGrid } from "@/components/product/ProductGrid";
import { ProductShowcaseRail } from "@/components/product/ProductShowcaseRail";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { siteConfig } from "@/constants/site";
import { findFallbackProductBySlug } from "@/data/catalog";
import { apiGet, apiList, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils/cn";
import { triggerFlyToCart } from "@/components/ui/FlyToCart";
import { useShop } from "@/lib/shop";
import { useProductStockSocket } from "@/lib/realtime";
function unique(values) {
  return [...new Set(values.filter((value) => Boolean(value && value.trim())))];
}
export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const { user } = useAuth();
  const { toast } = useToast();
  const { addToCart, addToWishlist, removeFromWishlist, clearCart, wishlist } = useShop();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedImage, setSelectedImage] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [tab, setTab] = useState("description");
  const [reviews, setReviews] = useState([]);
  const [reviewForm, setReviewForm] = useState({
    name: "",
    email: "",
    rating: 5,
    title: "",
    comment: "",
  });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewImages, setReviewImages] = useState([]);
  const [adding, setAdding] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState("50% 50%");
  const [failedSrcs, setFailedSrcs] = useState({});
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        setLoading(true);
        setError("");
        const applyLoadedProduct = (data) => {
          setProduct(data);
          try {
            const summary = { ...data };
            delete summary.related;
            const previous = JSON.parse(localStorage.getItem("ll_recently_viewed") ?? "[]");
            const next = [summary, ...previous.filter((item) => item?._id !== data._id)].slice(
              0,
              8,
            );
            localStorage.setItem("ll_recently_viewed", JSON.stringify(next));
            setRecentlyViewed(next.filter((item) => item._id !== data._id));
          } catch {
            // Recently viewed is a non-critical browser enhancement.
          }
          const firstEnabled =
            data.variants?.find(
              (variant) => variant.isEnabled !== false && Number(variant.stock ?? 0) > 0,
            ) ?? data.variants?.find((variant) => variant.isEnabled !== false);
          setSelectedSize(firstEnabled?.size ?? "");
          setSelectedColor(firstEnabled?.color ?? "");
          setSelectedImage(resolveImage(data.images?.[0] ?? firstEnabled?.images?.[0]));
          setQuantity(1);
        };
        try {
          const data = await apiGet(`/products/${encodeURIComponent(slug)}`);
          if (cancelled) return;
          if (data) {
            applyLoadedProduct(data);
          } else {
            const fallback = findFallbackProductBySlug(slug);
            if (fallback) {
              applyLoadedProduct(fallback);
            } else {
              setError("Product not found");
            }
          }
        } catch (cause) {
          if (cancelled) return;
          const fallback = findFallbackProductBySlug(slug);
          if (fallback) {
            applyLoadedProduct(fallback);
            setError("");
          } else {
            setError(errorMessage(cause));
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);
  const loadReviews = () => {
    if (!product?._id) return Promise.resolve();
    return apiList(`/reviews?productId=${encodeURIComponent(product._id)}&limit=20`)
      .then((result) => setReviews(result.items))
      .catch(() => setReviews([]));
  };
  useEffect(() => {
    void loadReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?._id]);
  useEffect(() => {
    if (!product) return;
    document.title = `${product.seo?.title ?? product.name} | ${siteConfig.name}`;
    const description =
      product.seo?.description ?? product.shortDescription ?? siteConfig.description;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", `${window.location.origin}/product/${product.slug}`);
  }, [product]);
  const enabledVariants = useMemo(
    () => (product?.variants ?? []).filter((variant) => variant.isEnabled !== false),
    [product],
  );
  const sizes = useMemo(
    () => unique(enabledVariants.map((variant) => variant.size)),
    [enabledVariants],
  );
  const colors = useMemo(
    () => unique(enabledVariants.map((variant) => variant.color)),
    [enabledVariants],
  );
  const selectedVariant = useMemo(() => {
    if (!enabledVariants.length) return undefined;
    return (
      enabledVariants.find(
        (variant) => variant.size === selectedSize && variant.color === selectedColor,
      ) ??
      enabledVariants.find((variant) => variant.size === selectedSize) ??
      enabledVariants[0]
    );
  }, [enabledVariants, selectedSize, selectedColor]);
  const maxStock = selectedVariant
    ? Number(selectedVariant.stock ?? 0)
    : Number(product?.stock ?? 0);
  useProductStockSocket(
    product?._id,
    (update) => {
      setProduct((current) => {
        if (!current) return current;
        if (update.variantSku) {
          return {
            ...current,
            stock: update.totalStock ?? current.stock,
            variants: current.variants.map((variant) =>
              variant.sku === update.variantSku ? { ...variant, stock: update.stock } : variant,
            ),
          };
        }
        return { ...current, stock: update.stock };
      });
    },
    { enabled: Boolean(product?._id) },
  );
  const fallbackImage = useMemo(
    () => (product ? getFallbackProductImage(product) : ""),
    [product],
  );
  const galleryImages = useMemo(() => {
    const raw = [...(product?.images ?? []), ...(selectedVariant?.images ?? [])];
    const resolved = unique(raw.map(resolveImage));
    if (resolved.length) return resolved;
    return fallbackImage ? [fallbackImage] : [];
  }, [product, selectedVariant, fallbackImage]);
  const activeImage =
    selectedImage && !failedSrcs[selectedImage]
      ? selectedImage
      : fallbackImage && !failedSrcs[fallbackImage]
        ? fallbackImage
        : "";
  const markImageFailed = (src) => {
    if (!src) return;
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (galleryImages.length && !galleryImages.includes(selectedImage)) {
        setSelectedImage(galleryImages[0] ?? "");
      }
    });
    return () => {
      active = false;
    };
  }, [galleryImages, selectedImage]);
  const inWishlist = Boolean(
    product &&
    wishlist.some(
      (item) =>
        String(typeof item.productId === "string" ? item.productId : item.productId?._id) ===
        product._id,
    ),
  );
  const handleAddToCart = async (event) => {
    if (!product) return;
    setAdding(true);
    try {
      await addToCart({
        productId: product._id,
        variantSku: selectedVariant?.sku ?? "",
        size: selectedSize,
        color: selectedColor,
        quantity,
      });
      triggerFlyToCart({
        sourceEl: event?.currentTarget,
        imageSrc: product.images?.[0] || "",
      });
    } catch {
      // Toast is shown by useShop.
    } finally {
      setAdding(false);
    }
  };
  const handleBuyNow = async () => {
    if (!product) return;
    setAdding(true);
    try {
      await clearCart();
      await addToCart({
        productId: product._id,
        variantSku: selectedVariant?.sku ?? "",
        size: selectedSize,
        color: selectedColor,
        quantity,
      });
      router.push(user ? "/checkout" : "/login?next=/checkout");
    } catch {
      // Toast is shown by useShop.
    } finally {
      setAdding(false);
    }
  };
  const handleReviewImages = (event) => {
    const files = [...(event.target.files ?? [])].slice(0, Math.max(0, 3 - reviewImages.length));
    void Promise.all(
      files.map(
        (file) =>
          new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
            reader.readAsDataURL(file);
          }),
      ),
    )
      .then((encoded) => setReviewImages((current) => [...current, ...encoded].slice(0, 3)))
      .catch(() => setReviewImages((current) => current));
    event.target.value = "";
  };
  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      await apiPost("/reviews", {
        productId: product._id,
        name: reviewForm.name,
        email: reviewForm.email || undefined,
        rating: reviewForm.rating,
        title: reviewForm.title,
        comment: reviewForm.comment,
        images: reviewImages,
      });
      toast({
        title: "Review submitted",
        description: "It will appear after approval.",
        variant: "success",
      });
      setReviewForm((current) => ({ ...current, title: "", comment: "" }));
      setReviewImages([]);
    } catch (cause) {
      toast({
        title: "Could not submit review",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setSubmittingReview(false);
    }
  };
  if (loading) {
    return (
      <Container className="py-12">
        <div className="grid animate-pulse gap-10 lg:grid-cols-2" aria-busy="true">
          <div className="aspect-square rounded-2xl bg-section" />
          <div className="space-y-4 py-8">
            <div className="h-8 w-2/3 rounded bg-section" />
            <div className="h-5 w-1/3 rounded bg-section" />
            <div className="h-24 rounded bg-section" />
          </div>
        </div>
      </Container>
    );
  }
  if (error || !product) {
    return (
      <Container className="py-16">
        <EmptyState
          title="Product not found"
          description={error || "This product is no longer available."}
          action={<Button onClick={() => window.history.back()}>Go back</Button>}
        />
      </Container>
    );
  }
  const effectivePrice = productPrice(product);
  const onSale = effectivePrice < Number(product.regularPrice ?? 0);
  const rating = Number(product.ratingAverage ?? 0);
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: (product.images ?? []).filter(Boolean),
    description: product.shortDescription || product.description || "",
    sku: product.sku,
    ...(product.brandId?.name ? { brand: { "@type": "Brand", name: product.brandId.name } } : {}),
    offers: {
      "@type": "Offer",
      price: effectivePrice,
      priceCurrency: product.currency || "INR",
      availability: maxStock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
    ...(rating > 0 && product.reviewCount
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: rating,
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  };
  return (
    <div className="bg-page py-8 lg:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <Container>
        <nav
          aria-label="Breadcrumb"
          className="mb-8 flex flex-wrap items-center gap-2 text-body-sm text-muted"
        >
          <Link href="/" className="hover:text-accent">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/shop" className="hover:text-accent">
            Shop
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-ink">{product.name}</span>
        </nav>

        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-3">
            <div className="relative aspect-square max-h-[620px] w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
              {activeImage ? (
                <button
                  type="button"
                  aria-label={zoomed ? "Close image zoom" : "Zoom image"}
                  aria-pressed={zoomed}
                  onClick={(event) => {
                    if (!zoomed) {
                      const rect = event.currentTarget.getBoundingClientRect();
                      const x = Math.round(((event.clientX - rect.left) / rect.width) * 100);
                      const y = Math.round(((event.clientY - rect.top) / rect.height) * 100);
                      setZoomOrigin(`${x}% ${y}%`);
                    }
                    setZoomed((current) => !current);
                  }}
                  onMouseMove={(event) => {
                    if (!zoomed) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
                    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
                    setZoomOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
                  }}
                  onMouseLeave={() => {
                    if (zoomed) setZoomOrigin("50% 50%");
                  }}
                  className={cn(
                    "relative block size-full overflow-hidden",
                    zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeImage}
                    alt={product.name}
                    onError={() => markImageFailed(activeImage)}
                    style={{ transformOrigin: zoomOrigin }}
                    className={cn(
                      "size-full object-contain object-center p-3 transition-transform duration-300 ease-out sm:p-6",
                      zoomed && "scale-[1.75]",
                    )}
                  />
                  <span className="absolute right-3 bottom-3 flex size-9 items-center justify-center rounded-full border border-line/60 bg-surface/95 text-muted shadow-sm backdrop-blur-xs">
                    <ZoomIn aria-hidden="true" className="size-4" />
                  </span>
                </button>
              ) : (
                <ProductPlaceholder name={product.name} />
              )}
              <div className="pointer-events-none absolute top-4 left-4 z-10 flex flex-wrap gap-2">
                {onSale ? <Badge variant="sale">Sale</Badge> : null}
                {product.isNewArrival ? <Badge variant="new">New</Badge> : null}
                {product.isBestSeller ? <Badge variant="default">Best seller</Badge> : null}
              </div>
            </div>

            {galleryImages.length > 1 ? (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {galleryImages.map((image, index) => {
                  const thumbSrc = image && !failedSrcs[image] ? image : fallbackImage;
                  return (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => {
                        setSelectedImage(image);
                        setZoomed(false);
                      }}
                      aria-label={`View image ${index + 1}`}
                      aria-pressed={image === selectedImage}
                      className={cn(
                        "relative size-20 shrink-0 overflow-hidden rounded-xl border bg-surface transition-colors",
                        image === selectedImage
                          ? "border-accent ring-1 ring-accent/40"
                          : "border-line hover:border-line-strong",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbSrc}
                        alt=""
                        onError={() => markImageFailed(thumbSrc)}
                        className="size-full object-contain object-center p-1"
                      />
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
                {product.sku ? `SKU ${product.sku}` : "Loom & Line"}
              </p>
              <h1 className="text-h2 font-medium tracking-tight">{product.name}</h1>
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1 text-body-sm text-highlight">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      aria-hidden="true"
                      className={cn("size-4", star <= Math.round(rating) && "fill-current")}
                    />
                  ))}
                  <span className="text-muted">
                    {rating > 0
                      ? `${rating.toFixed(1)} · ${product.reviewCount ?? 0} reviews`
                      : "No reviews yet"}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-h3 font-semibold text-ink">{money(effectivePrice)}</span>
              {onSale ? (
                <span className="text-body-lg text-subtle line-through">
                  {money(product.regularPrice)}
                </span>
              ) : null}
              {onSale && Number(product.regularPrice) > 0 ? (
                <Badge variant="sale">
                  {Math.round(
                    ((Number(product.regularPrice) - effectivePrice) /
                      Number(product.regularPrice)) *
                      100,
                  )}
                  % off
                </Badge>
              ) : null}
            </div>

            {product.shortDescription ? (
              <p className="text-body-lg text-muted">{product.shortDescription}</p>
            ) : null}

            {sizes.length ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-label-md font-medium text-ink">Size</p>
                  <Link
                    href="/pages/size-guide"
                    className="text-body-sm text-accent underline underline-offset-4"
                  >
                    Size guide
                  </Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={selectedSize === size}
                      onClick={() => setSelectedSize(size)}
                      className={cn(
                        "min-w-11 rounded-full border px-4 py-2 text-label-sm transition-colors",
                        selectedSize === size
                          ? "border-accent bg-accent text-on-accent"
                          : "border-line bg-surface text-ink hover:border-line-strong",
                      )}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {colors.length ? (
              <div className="space-y-2">
                <p className="text-label-md font-medium text-ink">Colour</p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-pressed={selectedColor === color}
                      onClick={() => setSelectedColor(color)}
                      className={cn(
                        "rounded-full border px-4 py-2 text-label-sm transition-colors",
                        selectedColor === color
                          ? "border-accent bg-accent text-on-accent"
                          : "border-line bg-surface text-ink hover:border-line-strong",
                      )}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <p className="text-label-md font-medium text-ink">Quantity</p>
              <div className="inline-flex items-center rounded-full border border-line bg-surface">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                  className="inline-flex size-10 items-center justify-center rounded-full text-ink disabled:opacity-40"
                >
                  <Minus aria-hidden="true" className="size-4" />
                </button>
                <span className="w-10 text-center text-label-md tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={maxStock > 0 && quantity >= maxStock}
                  onClick={() => setQuantity((current) => current + 1)}
                  className="inline-flex size-10 items-center justify-center rounded-full text-ink disabled:opacity-40"
                >
                  <Plus aria-hidden="true" className="size-4" />
                </button>
              </div>
              {maxStock <= 0 ? (
                <p className="text-body-sm text-danger">Out of stock</p>
              ) : maxStock <= 5 ? (
                <p className="text-body-sm text-warning">Only {maxStock} left in stock</p>
              ) : (
                <p className="text-body-sm text-success">In stock</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-3">
              <Button
                size="lg"
                disabled={maxStock <= 0 || adding}
                onClick={(event) => void handleAddToCart(event)}
                className="col-span-2 w-full sm:w-auto"
              >
                <ShoppingBag aria-hidden="true" className="size-4" />
                {adding ? "Adding…" : "Add to cart"}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                disabled={maxStock <= 0 || adding}
                onClick={() => void handleBuyNow()}
                className="w-full sm:w-auto"
              >
                Buy now
              </Button>
              <Button
                variant="tertiary"
                size="lg"
                aria-pressed={inWishlist}
                onClick={() =>
                  inWishlist
                    ? void removeFromWishlist(product._id)
                    : void addToWishlist(product._id)
                }
                className="w-full sm:w-auto"
              >
                <Heart
                  aria-hidden="true"
                  className={cn("size-4", inWishlist && "fill-current text-danger")}
                />
                {inWishlist ? "Saved" : "Save"}
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-12 border-t border-line pt-8 sm:mt-16">
          <div
            className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] sm:flex-wrap sm:gap-2 [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label="Product information"
          >
            {[
              ["description", "Description"],
              ["specifications", "Specifications"],
              ["reviews", `Reviews (${product.reviewCount ?? 0})`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={cn(
                  "shrink-0 border-b-2 px-2.5 py-2.5 text-label-sm font-medium whitespace-nowrap transition-colors sm:px-4 sm:py-3 sm:text-label-md",
                  tab === value
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="py-8">
            {tab === "description" ? (
              <div className="max-w-3xl space-y-4 text-body-lg text-muted">
                {product.description ? (
                  <div dangerouslySetInnerHTML={{ __html: product.description }} />
                ) : (
                  <p>
                    {product.shortDescription ||
                      "No description is available for this product yet."}
                  </p>
                )}
                {product.tags?.length ? (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {product.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {tab === "specifications" ? (
              <dl className="grid max-w-3xl gap-4 sm:grid-cols-2">
                {[
                  ["SKU", product.sku || "—"],
                  ["Product ID", product._id],
                  ["Available sizes", sizes.join(", ") || "—"],
                  ["Colours", colors.join(", ") || "—"],
                  ["HSN code", product.hsnCode || "—"],
                  ["Units sold", String(product.soldCount ?? 0)],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between gap-4 border-b border-line pb-2 text-body"
                  >
                    <dt className="shrink-0 text-muted">{label}</dt>
                    <dd className="min-w-0 truncate text-right text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {tab === "reviews" ? (
              <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] lg:gap-10">
                <div className="space-y-4">
                  {reviews.length ? (
                    reviews.map((review) => (
                      <Card key={review._id} padding="md">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-label-md font-medium text-ink">
                              {review.title || review.name}
                            </p>
                            <p className="text-body-sm text-subtle">
                              {review.name} · {shortDate(review.createdAt)}
                              {review.isVerifiedPurchase ? " · Verified purchase" : ""}
                            </p>
                          </div>
                          <span
                            className="flex items-center gap-0.5 text-highlight"
                            aria-label={`${review.rating} out of 5`}
                          >
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                aria-hidden="true"
                                className={cn("size-3.5", star <= review.rating && "fill-current")}
                              />
                            ))}
                          </span>
                        </div>
                        <p className="mt-3 text-body text-muted">{review.comment}</p>
                        {review.images?.length ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {review.images.map((image, index) => (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={index}
                                src={image}
                                alt={`Review photo ${index + 1}`}
                                className="size-20 rounded-md object-cover"
                                loading="lazy"
                              />
                            ))}
                          </div>
                        ) : null}
                      </Card>
                    ))
                  ) : (
                    <p className="text-body text-muted">
                      No approved reviews yet. Be the first to share your thoughts.
                    </p>
                  )}
                </div>

                <Card padding="md" className="h-fit">
                  <h3 className="text-h3">Write a review</h3>
                  <form
                    className="mt-5 space-y-4"
                    onSubmit={(event) => void handleReviewSubmit(event)}
                  >
                    <FormField id="review-name" label="Your name" required>
                      {(field) => (
                        <Input
                          {...field}
                          value={reviewForm.name}
                          onChange={(event) =>
                            setReviewForm((current) => ({ ...current, name: event.target.value }))
                          }
                          required
                        />
                      )}
                    </FormField>
                    <FormField id="review-email" label="Email (optional)">
                      {(field) => (
                        <Input
                          {...field}
                          type="email"
                          value={reviewForm.email}
                          onChange={(event) =>
                            setReviewForm((current) => ({ ...current, email: event.target.value }))
                          }
                        />
                      )}
                    </FormField>
                    <FormField id="review-rating" label="Rating" required>
                      {(field) => (
                        <Select
                          {...field}
                          value={reviewForm.rating}
                          onChange={(event) =>
                            setReviewForm((current) => ({
                              ...current,
                              rating: Number(event.target.value),
                            }))
                          }
                        >
                          {[5, 4, 3, 2, 1].map((value) => (
                            <option key={value} value={value}>
                              {value} star{value > 1 ? "s" : ""}
                            </option>
                          ))}
                        </Select>
                      )}
                    </FormField>
                    <FormField id="review-title" label="Title (optional)">
                      {(field) => (
                        <Input
                          {...field}
                          value={reviewForm.title}
                          onChange={(event) =>
                            setReviewForm((current) => ({ ...current, title: event.target.value }))
                          }
                        />
                      )}
                    </FormField>
                    <FormField id="review-comment" label="Your review" required>
                      {(field) => (
                        <Textarea
                          {...field}
                          value={reviewForm.comment}
                          onChange={(event) =>
                            setReviewForm((current) => ({
                              ...current,
                              comment: event.target.value,
                            }))
                          }
                          required
                        />
                      )}
                    </FormField>
                    <div className="space-y-2">
                      <label
                        htmlFor="review-images"
                        className="flex cursor-pointer items-center gap-2 text-label-md text-ink"
                      >
                        <ImagePlus aria-hidden="true" className="size-4" />
                        Add photos (optional, up to 3)
                      </label>
                      <input
                        id="review-images"
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleReviewImages}
                        disabled={reviewImages.length >= 3}
                        className="block w-full text-body-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:text-label-sm file:text-ink"
                      />
                      {reviewImages.length ? (
                        <div className="flex flex-wrap gap-2">
                          {reviewImages.map((image, index) => (
                            <div key={index} className="relative">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={image}
                                alt={`Review attachment ${index + 1}`}
                                className="size-16 rounded-md object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setReviewImages((current) =>
                                    current.filter((_, itemIndex) => itemIndex !== index),
                                  )
                                }
                                className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-[10px] text-on-inverse"
                                aria-label={`Remove attachment ${index + 1}`}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <Button type="submit" disabled={submittingReview} className="w-full">
                      {submittingReview ? "Submitting…" : "Submit review"}
                    </Button>
                    <p className="text-body-sm text-subtle">
                      Reviews are published after moderation.
                    </p>
                  </form>
                </Card>
              </div>
            ) : null}
          </div>
        </div>

        {/* Interactive Clothing Rail Showcase */}
        <div className="mt-16">
          <ProductShowcaseRail
            title="The Winter Rail Collection"
            subtitle="Curated Wardrobe Pieces · Interactive Rail"
          />
        </div>

        {product.related?.length ? (
          <section className="mt-16 border-t border-line pt-12">
            <h2 className="text-h2 font-medium tracking-tight">You may also like</h2>
            <div className="mt-8">
              <ProductGrid products={product.related} emptyAction={false} />
            </div>
          </section>
        ) : null}

        {recentlyViewed.length ? (
          <section className="mt-16 border-t border-line pt-12">
            <h2 className="text-h2 font-medium tracking-tight">Recently viewed</h2>
            <div className="mt-8">
              <ProductGrid products={recentlyViewed} emptyAction={false} />
            </div>
          </section>
        ) : null}
      </Container>
    </div>
  );
}
