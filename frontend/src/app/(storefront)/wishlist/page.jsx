"use client";
import { Heart, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { ProductCardSkeleton } from "@/components/product/ProductCard";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useShop } from "@/lib/shop";
export default function WishlistPage() {
  const { wishlist, refresh } = useShop();
  const { user, ready } = useAuth();
  const { toast } = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const ids = wishlist
    .map((item) =>
      typeof item.productId === "string" ? item.productId : String(item.productId?._id ?? ""),
    )
    .filter(Boolean);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        if (!user || !ids.length) {
          setProducts([]);
          setLoading(false);
          return;
        }
        setLoading(true);
        try {
          const loaded = await Promise.all(
            ids.map((id) => apiGet(`/products/${encodeURIComponent(id)}`).catch(() => null)),
          );
          if (cancelled) return;
          const populated = wishlist
            .map((item) => (typeof item.productId === "string" ? null : item.productId))
            .filter((item) => Boolean(item));
          const resolved = loaded
            .filter((item) => Boolean(item))
            .map((item) => {
              const fallback = populated.find((entry) => String(entry._id) === item._id);
              return {
                _id: item._id,
                name: item.name || fallback?.name || "Product",
                slug: item.slug || fallback?.slug || "",
                regularPrice: item.regularPrice ?? fallback?.regularPrice ?? 0,
                discountedPrice: item.discountedPrice ?? fallback?.discountedPrice ?? 0,
                images: item.images?.length ? item.images : (fallback?.images ?? []),
                shortDescription: item.shortDescription,
                stock: item.stock ?? fallback?.stock ?? 10,
                hasVariants: item.hasVariants ?? fallback?.hasVariants ?? false,
                variants: item.variants ?? fallback?.variants ?? [],
                ratingAverage: item.ratingAverage ?? fallback?.ratingAverage ?? 0,
                reviewCount: item.reviewCount ?? fallback?.reviewCount ?? 0,
                isNewArrival: item.isNewArrival ?? fallback?.isNewArrival ?? false,
                isBestSeller: item.isBestSeller ?? fallback?.isBestSeller ?? false,
                brandId: item.brandId ?? fallback?.brandId,
                categoryId: item.categoryId ?? fallback?.categoryId,
              };
            });
          setProducts(resolved);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
    // ids is derived from wishlist; re-run whenever the wishlist changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wishlist, user, ready]);
  const moveToCart = async (id) => {
    setBusyId(id);
    try {
      await apiPost(`/wishlist/${encodeURIComponent(id)}/move-to-cart`);
      await refresh();
      toast({ title: "Moved to cart", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not move to cart",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setBusyId("");
    }
  };
  if (ready && !user) {
    return (
      <Container className="py-16">
        <EmptyState
          icon={<Heart aria-hidden="true" className="size-8" />}
          title="Sign in to see your wishlist"
          description="Your saved pieces are tied to your account so you can pick up where you left off."
          action={<ButtonLink href="/login?next=/wishlist">Sign in</ButtonLink>}
        />
      </Container>
    );
  }
  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 space-y-2">
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Saved for later</p>
          <h1 className="text-h1 font-medium tracking-tight">Your wishlist</h1>
        </div>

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
            <ProductGrid products={products} emptyAction={false} />
            <div className="mt-8 flex flex-wrap gap-3">
              {products.map((product) => (
                <Button
                  key={product._id}
                  variant="secondary"
                  size="sm"
                  disabled={busyId === product._id}
                  onClick={() => void moveToCart(product._id)}
                >
                  <ShoppingBag aria-hidden="true" className="size-4" />
                  Move {product.name} to cart
                </Button>
              ))}
            </div>
          </>
        ) : (
          <EmptyState
            icon={<Heart aria-hidden="true" className="size-8" />}
            title="Nothing saved yet"
            description="Tap the heart on any product to save it here for later."
            action={<ButtonLink href="/shop">Find something you love</ButtonLink>}
          />
        )}
      </Container>
    </div>
  );
}
