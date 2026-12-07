"use client";
import { ArrowLeft, CreditCard, Lock, Truck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProductPlaceholder, resolveImage } from "@/components/product/ProductCard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import { loadRazorpayCheckout } from "@/lib/razorpay";
import { useShop } from "@/lib/shop";
import { cn } from "@/lib/utils/cn";

const emptyAddress = {
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
};

const PAYMENT_METHODS = [
  { value: "cod", label: "Cash on delivery", hint: "Pay when your order arrives." },
  {
    value: "razorpay",
    label: "Razorpay",
    hint: "Card, UPI and net banking. Demo mode if no gateway is configured.",
  },
  {
    value: "stripe",
    label: "Stripe",
    hint: "Secure card checkout. Demo mode if no gateway is configured.",
  },
  {
    value: "paypal",
    label: "PayPal",
    hint: "Pay with your PayPal account. Demo mode if no gateway is configured.",
  },
  {
    value: "bank-transfer",
    label: "Bank transfer",
    hint: "We will share bank details after your order is placed.",
  },
];

function AddressFields({ prefix, address, onChange }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id={`${prefix}-fullName`} label="Full name" required className="sm:col-span-2">
        {(field) => (
          <Input
            {...field}
            autoComplete="name"
            value={address.fullName}
            onChange={(event) => onChange({ fullName: event.target.value })}
            required
          />
        )}
      </FormField>
      <FormField id={`${prefix}-phone`} label="Phone" required>
        {(field) => (
          <Input
            {...field}
            type="tel"
            autoComplete="tel"
            value={address.phone}
            onChange={(event) => onChange({ phone: event.target.value })}
            required
          />
        )}
      </FormField>
      <FormField id={`${prefix}-postalCode`} label="Postal code" required>
        {(field) => (
          <Input
            {...field}
            autoComplete="postal-code"
            value={address.postalCode}
            onChange={(event) => onChange({ postalCode: event.target.value })}
            required
          />
        )}
      </FormField>
      <FormField id={`${prefix}-line1`} label="Address line 1" required className="sm:col-span-2">
        {(field) => (
          <Input
            {...field}
            autoComplete="address-line1"
            value={address.line1}
            onChange={(event) => onChange({ line1: event.target.value })}
            required
          />
        )}
      </FormField>
      <FormField id={`${prefix}-line2`} label="Address line 2 (optional)" className="sm:col-span-2">
        {(field) => (
          <Input
            {...field}
            autoComplete="address-line2"
            value={address.line2}
            onChange={(event) => onChange({ line2: event.target.value })}
          />
        )}
      </FormField>
      <FormField id={`${prefix}-city`} label="City" required>
        {(field) => (
          <Input
            {...field}
            autoComplete="address-level2"
            value={address.city}
            onChange={(event) => onChange({ city: event.target.value })}
            required
          />
        )}
      </FormField>
      <FormField id={`${prefix}-state`} label="State" required>
        {(field) => (
          <Input
            {...field}
            autoComplete="address-level1"
            value={address.state}
            onChange={(event) => onChange({ state: event.target.value })}
            required
          />
        )}
      </FormField>
      <FormField id={`${prefix}-country`} label="Country" required className="sm:col-span-2">
        {(field) => (
          <Input
            {...field}
            autoComplete="country-name"
            value={address.country}
            onChange={(event) => onChange({ country: event.target.value })}
            required
          />
        )}
      </FormField>
    </div>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, ready } = useAuth();
  const { cart, clearCart } = useShop();
  const { toast } = useToast();
  const [shipping, setShipping] = useState(emptyAddress);
  const [billing, setBilling] = useState(emptyAddress);
  const [billingSame, setBillingSame] = useState(true);
  const [saveAddress, setSaveAddress] = useState(false);
  const [shippingMethods, setShippingMethods] = useState([]);
  const [shippingMethodId, setShippingMethodId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const prefilledRef = useRef(false);

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login?next=/checkout");
    }
  }, [ready, user, router]);

  useEffect(() => {
    if (!user || prefilledRef.current) return;
    prefilledRef.current = true;
    const validSaved = (user.addresses ?? []).filter((address) =>
      Boolean(address && typeof address === "object" && "line1" in address),
    );
    const preferred = validSaved.find((entry) => entry.isDefault) ?? validSaved[0];
    if (preferred) {
      setShipping((current) =>
        current.line1
          ? current
          : {
              fullName: preferred.fullName ?? user.name ?? "",
              phone: preferred.phone ?? user.mobile ?? "",
              line1: preferred.line1 ?? "",
              line2: preferred.line2 ?? "",
              city: preferred.city ?? "",
              state: preferred.state ?? "",
              postalCode: preferred.postalCode ?? "",
              country: preferred.country ?? "India",
            },
      );
    } else {
      setShipping((current) => ({
        ...current,
        fullName: current.fullName || user.name || "",
        phone: current.phone || user.mobile || "",
      }));
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    const pincode = shipping.postalCode.replace(/\D/g, "");
    const state = shipping.state.trim();
    if (pincode.length < 6) {
      queueMicrotask(() => {
        if (!active) return;
        setShippingMethods([]);
        setShippingMethodId("");
      });
      return () => {
        active = false;
      };
    }
    const timer = window.setTimeout(() => {
      const query = new URLSearchParams({ pincode, state });
      void apiGet(`/shipping/methods?${query}`)
        .then((methods) => {
          if (!active) return;
          setShippingMethods(methods);
          setShippingMethodId((current) =>
            methods.some((method) => method._id === current) ? current : (methods[0]?._id ?? ""),
          );
        })
        .catch(() => {
          if (!active) setShippingMethods([]);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [shipping.postalCode, shipping.state]);

  if (!ready) {
    return (
      <Container className="py-20 text-center text-body text-muted">Loading checkout…</Container>
    );
  }

  if (!user) {
    return (
      <Container className="py-16">
        <EmptyState
          icon={<Lock aria-hidden="true" className="size-8" />}
          title="Sign in to place your order"
          description="An account is required to complete checkout, track deliveries, and manage invoices. Your cart items will stay saved."
          action={<ButtonLink href="/login?next=/checkout">Sign in to continue</ButtonLink>}
        />
      </Container>
    );
  }

  if (!cart.items.length) {
    return (
      <Container className="py-16">
        <EmptyState
          title="Nothing to check out"
          description="Add a few pieces to your cart before placing an order."
          action={<ButtonLink href="/shop">Shop the collection</ButtonLink>}
        />
      </Container>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!user) {
      router.replace("/login?next=/checkout");
      return;
    }
    setSubmitting(true);
    try {
      const result = await apiPost("/orders/checkout", {
        shippingAddress: shipping,
        billingAddress: billingSame ? shipping : billing,
        shippingMethodId: shippingMethodId || undefined,
        paymentMethod,
        code: cart.couponCode || undefined,
        saveAddress,
        notes,
      });

      if (result.payment.provider === "razorpay" && result.payment.mode !== "demo") {
        const RazorpayCheckout = await loadRazorpayCheckout();
        const checkout = new RazorpayCheckout({
          key: result.payment.publicKey,
          amount: Math.round(result.payment.amount * 100),
          currency: result.payment.currency,
          name: "Loom & Line",
          order_id: result.payment.providerOrderId,
          prefill: {
            name: shipping.fullName,
            email: user.email,
            contact: shipping.phone,
          },
          handler: async (paymentResponse) => {
            try {
              await apiPost("/payments/verify", {
                orderId: result.order._id,
                provider: "razorpay",
                providerPaymentId: paymentResponse.razorpay_payment_id,
                signature: paymentResponse.razorpay_signature,
              });
              await clearCart();
              const query = new URLSearchParams({
                order: result.order.orderNumber,
                id: result.order._id,
                provider: "razorpay",
                mode: result.payment.mode,
              });
              router.push(`/checkout/success?${query.toString()}`);
            } catch (cause) {
              toast({
                title: "Payment verification failed",
                description: errorMessage(cause),
                variant: "error",
              });
            }
          },
          modal: {
            ondismiss: () => setSubmitting(false),
          },
        });
        checkout.on("payment.failed", (evt) => {
          toast({
            title: "Payment failed",
            description: evt.error?.description ?? "The provider could not complete payment.",
            variant: "error",
          });
        });
        checkout.open();
        return;
      }

      if (result.payment.checkoutUrl) {
        window.location.assign(result.payment.checkoutUrl);
        return;
      }

      await clearCart();
      const query = new URLSearchParams({
        order: result.order.orderNumber,
        id: result.order._id,
        mode: result.payment.mode,
        provider: result.payment.provider,
      });
      router.push(`/checkout/success?${query.toString()}`);
    } catch (cause) {
      if (cause?.status === 401) {
        router.replace("/login?next=/checkout");
      }
      toast({ title: "Checkout failed", description: errorMessage(cause), variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const savedAddresses = (user.addresses ?? []).filter((address) =>
    Boolean(address && typeof address === "object" && "line1" in address),
  );

  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 space-y-2">
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Almost there</p>
          <h1 className="text-h1 font-medium tracking-tight">Checkout</h1>
        </div>

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start"
        >
          <div className="space-y-6">
            <Card padding="md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-h3">Shipping address</h2>
                <span className="text-body-sm text-success">
                  Signed in as {user.name} ({user.email})
                </span>
              </div>

              {savedAddresses.length ? (
                <div className="mt-5 max-w-md">
                  <FormField id="saved-address" label="Use a saved address">
                    {(field) => (
                      <select
                        {...field}
                        id="saved-address"
                        defaultValue=""
                        onChange={(event) => {
                          const index = Number(event.target.value);
                          const address = savedAddresses[index];
                          if (!address) return;
                          setShipping({
                            fullName: address.fullName ?? user.name ?? "",
                            phone: address.phone ?? user.mobile ?? "",
                            line1: address.line1 ?? "",
                            line2: address.line2 ?? "",
                            city: address.city ?? "",
                            state: address.state ?? "",
                            postalCode: address.postalCode ?? "",
                            country: address.country ?? "India",
                          });
                        }}
                        className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-label-md text-ink"
                      >
                        <option value="">Enter a new address</option>
                        {savedAddresses.map((address, index) => (
                          <option key={`${address.line1}-${index}`} value={index}>
                            {address.fullName} — {address.line1}, {address.city}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>
                </div>
              ) : null}

              <div className="mt-5">
                <AddressFields
                  prefix="shipping"
                  address={shipping}
                  onChange={(patch) => setShipping((current) => ({ ...current, ...patch }))}
                />
              </div>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-h3">Billing address</h2>
                <div className="flex items-center gap-3">
                  <span className="text-body-sm text-muted">Same as shipping</span>
                  <Switch
                    checked={billingSame}
                    onCheckedChange={(checked) => {
                      setBillingSame(checked);
                      if (checked) setBilling(shipping);
                    }}
                    label="Billing address same as shipping"
                  />
                </div>
              </div>
              {!billingSame ? (
                <div className="mt-5">
                  <AddressFields
                    prefix="billing"
                    address={billing}
                    onChange={(patch) => setBilling((current) => ({ ...current, ...patch }))}
                  />
                </div>
              ) : null}
              <div className="mt-5 flex items-center gap-3 border-t border-line pt-4">
                <Switch
                  checked={saveAddress}
                  onCheckedChange={setSaveAddress}
                  label="Save this address to my account"
                />
                <span className="text-body-sm text-muted">Save this address to my account</span>
              </div>
            </Card>

            <Card padding="md">
              <h2 className="flex items-center gap-2 text-h3">
                <Truck aria-hidden="true" className="size-5 text-accent" />
                Delivery method
              </h2>
              {shippingMethods.length ? (
                <div className="mt-5 space-y-3">
                  {shippingMethods.map((method) => (
                    <label
                      key={method._id}
                      className={cn(
                        "flex cursor-pointer items-start justify-between gap-4 rounded-md border p-4 transition-colors",
                        shippingMethodId === method._id
                          ? "border-accent bg-accent-soft"
                          : "border-line hover:border-line-strong",
                      )}
                    >
                      <span className="flex gap-3">
                        <input
                          type="radio"
                          name="shippingMethod"
                          value={method._id}
                          checked={shippingMethodId === method._id}
                          onChange={() => setShippingMethodId(method._id)}
                          className="mt-1 accent-accent"
                        />
                        <span>
                          <span className="block text-label-md font-medium text-ink">
                            {method.name}
                          </span>
                          <span className="block text-body-sm text-muted">
                            {method.description || method.estimatedDays || "Standard delivery"}
                          </span>
                        </span>
                      </span>
                      <span className="text-label-md font-medium text-ink">
                        {Number(method.price) > 0 ? money(method.price) : "Free"}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-body text-muted">
                  {shipping.postalCode.length >= 6
                    ? "No delivery methods are available for this postal code. You can continue and we will confirm availability."
                    : "Enter a postal code to see available delivery methods."}
                </p>
              )}
            </Card>

            <Card padding="md">
              <h2 className="flex items-center gap-2 text-h3">
                <CreditCard aria-hidden="true" className="size-5 text-accent" />
                Payment method
              </h2>
              <div className="mt-5 space-y-3">
                {PAYMENT_METHODS.map((method) => (
                  <label
                    key={method.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors",
                      paymentMethod === method.value
                        ? "border-accent bg-accent-soft"
                        : "border-line hover:border-line-strong",
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method.value}
                      checked={paymentMethod === method.value}
                      onChange={() => setPaymentMethod(method.value)}
                      className="mt-1 accent-accent"
                    />
                    <span>
                      <span className="block text-label-md font-medium text-ink">
                        {method.label}
                      </span>
                      <span className="block text-body-sm text-muted">{method.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Card>

            <Card padding="md">
              <FormField id="order-notes" label="Order notes (optional)">
                {(field) => (
                  <textarea
                    {...field}
                    rows={3}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    className="w-full rounded-md border border-line bg-surface px-4 py-3 text-body text-ink placeholder:text-subtle focus:border-accent focus:outline-none"
                  />
                )}
              </FormField>
            </Card>
          </div>

          <Card padding="md" className="h-fit lg:sticky lg:top-24">
            <h2 className="text-h3">Your order</h2>
            <ul className="mt-5 space-y-3 border-b border-line pb-5">
              {cart.items.map((item) => {
                const image = resolveImage(item.image);
                return (
                  <li key={item.id} className="flex items-center gap-3">
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-md border border-line bg-section">
                      {image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image} alt={item.name} className="size-full object-cover" />
                      ) : (
                        <ProductPlaceholder name={item.name} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-body font-medium text-ink">{item.name}</p>
                      <p className="text-body-sm text-subtle">Qty {item.quantity}</p>
                    </div>
                    <p className="text-body font-medium tabular-nums">{money(item.lineTotal)}</p>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-5 space-y-3 text-body">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Subtotal</dt>
                <dd className="tabular-nums">{money(cart.subtotal)}</dd>
              </div>
              {Number(cart.discount) > 0 ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Discount</dt>
                  <dd className="tabular-nums text-success">−{money(cart.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Shipping</dt>
                <dd className="tabular-nums">
                  {Number(cart.shippingCharges) > 0 ? money(cart.shippingCharges) : "Free"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Tax</dt>
                <dd className="tabular-nums">{money(cart.tax?.total ?? 0)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-line pt-4 text-label-lg font-medium">
                <dt>Total</dt>
                <dd className="tabular-nums">{money(cart.total)}</dd>
              </div>
            </dl>

            <Button type="submit" size="lg" className="mt-6 w-full" disabled={submitting}>
              {submitting ? "Placing order…" : `Place order · ${money(cart.total)}`}
            </Button>
            <Link
              href="/cart"
              className="mt-4 flex items-center justify-center gap-1.5 text-body-sm text-muted hover:text-accent"
            >
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              Back to cart
            </Link>
          </Card>
        </form>
      </Container>
    </div>
  );
}
