"use client";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Tag } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getFallbackProductImage, resolveImage } from "@/lib/images";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { apiGet, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import { useShop } from "@/lib/shop";
export default function CartPage() {
  const { user, ready } = useAuth();
  const {
    cart,
    cartCount,
    updateQuantity,
    updateCartItem,
    removeFromCart,
    applyCoupon,
    removeCoupon,
  } = useShop();
  const { toast } = useToast();
  const [coupon, setCoupon] = useState("");
  const [busyItem, setBusyItem] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [removingCoupon, setRemovingCoupon] = useState(false);
  const [variantsByProduct, setVariantsByProduct] = useState({});
  const productIds = [...new Set(cart.items.map((item) => item.productId))].join(",");
  useEffect(() => {
    let cancelled = false;
    const ids = productIds ? productIds.split(",") : [];
    void Promise.all(
      ids.map(async (id) => {
        try {
          const product = await apiGet(`/products/${id}`);
          return [id, (product.variants ?? []).filter((variant) => variant.isEnabled !== false)];
        } catch {
          return [id, []];
        }
      }),
    ).then((entries) => {
      if (!cancelled) setVariantsByProduct(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [productIds]);
  const runItemAction = async (id, action) => {
    setBusyItem(id);
    try {
      await action();
    } catch (cause) {
      toast({ title: "Could not update cart", description: errorMessage(cause), variant: "error" });
    } finally {
      setBusyItem("");
    }
  };
  const handleCoupon = async (event) => {
    event.preventDefault();
    if (!coupon.trim()) return;
    setApplyingCoupon(true);
    try {
      await applyCoupon(coupon.trim());
      setCoupon("");
    } catch (cause) {
      toast({ title: "Coupon not applied", description: errorMessage(cause), variant: "error" });
    } finally {
      setApplyingCoupon(false);
    }
  };
  if (!cart.items.length) {
    return (
      <Container className="py-16">
        <h1 className="mb-8 text-h1 font-medium tracking-tight">Your cart</h1>
        <EmptyState
          icon={<ShoppingBag aria-hidden="true" className="size-8" />}
          title="Your cart is empty"
          description="Discover pieces you will love and add them to your cart to get started."
          action={<ButtonLink href="/shop">Explore the shop</ButtonLink>}
        />
      </Container>
    );
  }
  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Your selection</p>
            <h1 className="mt-2 text-h1 font-medium tracking-tight">Your cart</h1>
          </div>
          <p className="text-body text-muted">
            {cartCount} {cartCount === 1 ? "item" : "items"}
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="hidden grid-cols-[minmax(0,1fr)_8rem_9rem_3rem] gap-4 border-b border-line px-6 py-4 text-label-sm text-subtle uppercase md:grid">
              <span>Product</span>
              <span>Price</span>
              <span>Quantity</span>
              <span className="sr-only">Actions</span>
            </div>

            <ul className="divide-y divide-line">
              {cart.items.map((item) => {
                const fallbackImage = getFallbackProductImage(item);
                const image = resolveImage(item.image) || fallbackImage;
                const lineBusy = busyItem === item.id;
                return (
                  <li
                    key={item.id}
                    className="grid gap-3.5 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_8rem_9rem_3rem] md:items-center md:gap-4 md:px-6"
                  >
                    <div className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
                      <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image}
                          alt={item.name}
                          onError={(event) => {
                            const img = event.currentTarget;
                            if (img.dataset.fallbackApplied) return;
                            img.dataset.fallbackApplied = "1";
                            img.src = fallbackImage;
                          }}
                          className="size-full object-contain object-center p-1"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/shop?search=${encodeURIComponent(item.name)}`}
                          className="line-clamp-2 text-label-md font-medium text-ink hover:text-accent"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-1 text-body-sm text-subtle">
                          {[item.size, item.color].filter(Boolean).join(" / ") || "Standard"}
                        </p>
                        {(variantsByProduct[item.productId]?.length ?? 0) > 0 ? (
                          <label className="mt-2 block w-full max-w-56">
                            <span className="sr-only">Change size or colour for {item.name}</span>
                            <Select
                              value={item.variantSku}
                              disabled={lineBusy}
                              onChange={(event) => {
                                const variant = variantsByProduct[item.productId]?.find(
                                  (entry) => entry.sku === event.target.value,
                                );
                                if (!variant) return;
                                void runItemAction(item.id, () =>
                                  updateCartItem(
                                    item.id,
                                    Math.min(
                                      item.quantity,
                                      Number(variant.stock ?? item.quantity) || item.quantity,
                                    ),
                                    variant.sku,
                                    variant.size ?? "",
                                    variant.color ?? "",
                                  ),
                                );
                              }}
                              className="h-9 px-2 text-body-sm sm:h-10"
                            >
                              {variantsByProduct[item.productId]?.map((variant) => (
                                <option key={variant.sku} value={variant.sku}>
                                  {[variant.size, variant.color].filter(Boolean).join(" / ") ||
                                    variant.sku}
                                  {Number(variant.stock ?? 0) <= 0 ? " (out of stock)" : ""}
                                </option>
                              ))}
                            </Select>
                          </label>
                        ) : item.variantSku ? (
                          <p className="text-body-sm text-subtle">{item.variantSku}</p>
                        ) : null}
                        {!item.available ? (
                          <p className="mt-1 text-body-sm text-danger">Out of stock</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-line/60 pt-3 md:contents md:border-0 md:pt-0">
                      <p className="text-label-md font-semibold text-ink tabular-nums md:text-right md:font-medium">
                        {money(item.unitPrice)}
                      </p>

                      <div className="flex items-center gap-2 md:contents">
                        <div className="inline-flex w-fit items-center rounded-full border border-line bg-page">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.name}`}
                            disabled={lineBusy || item.quantity <= 1}
                            onClick={() =>
                              void runItemAction(item.id, () =>
                                updateQuantity(item.id, item.quantity - 1),
                              )
                            }
                            className="inline-flex size-9 items-center justify-center rounded-full text-ink disabled:opacity-40"
                          >
                            <Minus aria-hidden="true" className="size-3.5" />
                          </button>
                          <span className="w-8 text-center text-label-sm tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.name}`}
                            disabled={lineBusy || (item.stock > 0 && item.quantity >= item.stock)}
                            onClick={() =>
                              void runItemAction(item.id, () =>
                                updateQuantity(item.id, item.quantity + 1),
                              )
                            }
                            className="inline-flex size-9 items-center justify-center rounded-full text-ink disabled:opacity-40"
                          >
                            <Plus aria-hidden="true" className="size-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          aria-label={`Remove ${item.name} from cart`}
                          disabled={lineBusy}
                          onClick={() => void runItemAction(item.id, () => removeFromCart(item.id))}
                          className="inline-flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger/10 hover:text-danger disabled:opacity-40"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <Card padding="md" className="h-fit lg:sticky lg:top-24">
            <h2 className="text-h3">Order summary</h2>

            <form onSubmit={(event) => void handleCoupon(event)} className="mt-5 flex gap-2">
              <Input
                aria-label="Coupon code"
                placeholder="Coupon code"
                value={coupon}
                onChange={(event) => setCoupon(event.target.value)}
                className="h-10 rounded-full px-4 text-body-sm"
              />
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                disabled={applyingCoupon || !coupon.trim()}
              >
                <Tag aria-hidden="true" className="size-4" />
                Apply
              </Button>
            </form>
            {cart.couponCode ? (
              <div className="mt-2 flex items-center justify-between gap-2 text-body-sm">
                <p className="text-success">Coupon {cart.couponCode} applied.</p>
                <button
                  type="button"
                  disabled={removingCoupon}
                  onClick={() => {
                    setRemovingCoupon(true);
                    void removeCoupon()
                      .catch((cause) => {
                        toast({
                          title: "Could not remove coupon",
                          description: errorMessage(cause),
                          variant: "error",
                        });
                      })
                      .finally(() => setRemovingCoupon(false));
                  }}
                  className="font-medium text-muted underline underline-offset-4 hover:text-danger disabled:opacity-50"
                >
                  {removingCoupon ? "Removing…" : "Remove"}
                </button>
              </div>
            ) : null}

            <dl className="mt-6 space-y-3 border-t border-line pt-5 text-body">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Subtotal</dt>
                <dd className="tabular-nums text-ink">{money(cart.subtotal)}</dd>
              </div>
              {Number(cart.discount) > 0 ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Discount</dt>
                  <dd className="tabular-nums text-success">−{money(cart.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Shipping</dt>
                <dd className="tabular-nums text-ink">
                  {Number(cart.shippingCharges) > 0 ? money(cart.shippingCharges) : "Free"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Tax</dt>
                <dd className="tabular-nums text-ink">{money(cart.tax?.total ?? 0)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-4 text-label-lg font-medium">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(cart.total)}</dd>
              </div>
            </dl>

            <ButtonLink
              href={ready && !user ? "/login?next=/checkout" : "/checkout"}
              size="lg"
              className="mt-6 w-full"
            >
              {ready && !user ? "Sign in to checkout" : "Proceed to checkout"}
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
            {ready && !user ? (
              <p className="mt-2.5 text-center text-body-sm text-subtle">
                Your cart items will stay saved when you sign in.
              </p>
            ) : null}
            <Link
              href="/shop"
              className="mt-4 block text-center text-body-sm text-muted underline underline-offset-4 hover:text-accent"
            >
              Continue shopping
            </Link>
          </Card>
        </div>
      </Container>
    </div>
  );
}
