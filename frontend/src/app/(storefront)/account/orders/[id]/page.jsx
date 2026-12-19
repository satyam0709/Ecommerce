"use client";
import { Download, ImagePlus, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getFallbackProductImage, resolveImage } from "@/lib/images";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { OrderTracking } from "@/components/order/OrderTracking";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, shortDate } from "@/lib/format";
import { useSocketEvent } from "@/lib/realtime";
const NON_CANCELLABLE = ["Shipped", "Delivered", "Cancelled", "Refunded"];
function AddressBlock({ title, address }) {
  return (
    <div>
      <h3 className="text-label-md font-medium text-ink">{title}</h3>
      <address className="mt-2 space-y-0.5 text-body text-muted not-italic">
        <p className="text-ink">{address.fullName}</p>
        <p>{address.line1}</p>
        {address.line2 ? <p>{address.line2}</p> : null}
        <p>
          {address.city}, {address.state} {address.postalCode}
        </p>
        <p>{address.country}</p>
        <p>{address.phone}</p>
      </address>
    </div>
  );
}
export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = typeof params.id === "string" ? params.id : "";
  const { user, ready } = useAuth();
  const { toast } = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [returnImages, setReturnImages] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=/account/orders/${id}`);
  }, [ready, user, router, id]);
  useEffect(() => {
    if (!ready || !user || !id) return;
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        setLoading(true);
        try {
          const data = await apiGet(`/orders/${encodeURIComponent(id)}`);
          if (!cancelled) setOrder(data);
        } catch (cause) {
          if (!cancelled)
            toast({
              title: "Could not load order",
              description: errorMessage(cause),
              variant: "error",
            });
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [ready, user, id, toast]);
  useSocketEvent(
    "order:status",
    async (payload) => {
      if (String(payload?.orderId) !== String(id)) return;
      try {
        const refreshed = await apiGet(`/orders/${encodeURIComponent(id)}`);
        setOrder(refreshed);
      } catch (cause) {
        toast({
          title: "Could not refresh delivery tracking",
          description: errorMessage(cause),
          variant: "error",
        });
      }
    },
    { enabled: Boolean(ready && user && id) },
  );
  const downloadInvoice = async () => {
    if (!order) return;
    try {
      const blob = await apiGet(`/orders/${encodeURIComponent(order._id)}/invoice.pdf`, {
        raw: true,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${order.invoiceNumber || order.orderNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (cause) {
      toast({
        title: "Could not download invoice",
        description: errorMessage(cause),
        variant: "error",
      });
    }
  };
  const submitAction = async () => {
    if (!order || !action) return;
    if (!reason.trim()) {
      toast({ title: "Please provide a reason", variant: "info" });
      return;
    }
    setSubmitting(true);
    try {
      if (action.type === "cancel") {
        const updated = await apiPost(`/orders/${encodeURIComponent(order._id)}/cancel`, {
          reason,
        });
        setOrder((current) => (current ? { ...current, ...updated } : updated));
        toast({ title: "Order cancelled", variant: "success" });
      } else {
        await apiPost("/returns", {
          orderId: order._id,
          orderItemId: action.item._id,
          reason,
          description,
          images: returnImages,
        });
        toast({
          title: "Return requested",
          description: "Our team will review your request.",
          variant: "success",
        });
        const refreshed = await apiGet(`/orders/${encodeURIComponent(order._id)}`);
        setOrder(refreshed);
      }
      setAction(null);
      setReason("");
      setDescription("");
      setReturnImages([]);
    } catch (cause) {
      toast({ title: "Request failed", description: errorMessage(cause), variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };
  if (!ready)
    return <Container className="py-20 text-center text-body text-muted">Loading order…</Container>;
  if (!user) return null;
  if (loading) {
    return (
      <Container className="py-16">
        <div
          className="h-96 animate-pulse rounded-lg border border-line bg-section"
          aria-busy="true"
        />
      </Container>
    );
  }
  if (!order) {
    return (
      <Container className="py-16">
        <EmptyState
          title="Order not found"
          description="This order is not available on your account."
          action={<Button onClick={() => router.push("/account/orders")}>Back to orders</Button>}
        />
      </Container>
    );
  }
  const canCancel = !NON_CANCELLABLE.includes(order.status);
  return (
    <div className="bg-page py-6 lg:py-10">
      <div className="w-full">
        <nav
          aria-label="Breadcrumb"
          className="mb-5 flex flex-wrap items-center gap-2 text-body-sm text-muted sm:mb-6"
        >
          <Link href="/account" className="hover:text-accent">
            Account
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/account/orders" className="hover:text-accent">
            Orders
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-ink">{order.orderNumber}</span>
        </nav>

        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Order details</p>
            <h1 className="mt-2 text-h2 font-medium tracking-tight">{order.orderNumber}</h1>
            <p className="mt-1 text-body text-muted">Placed {shortDate(order.createdAt)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                order.status === "Delivered"
                  ? "success"
                  : order.status === "Cancelled"
                    ? "danger"
                    : "default"
              }
            >
              {order.status}
            </Badge>
            <Badge variant={order.paymentStatus === "paid" ? "success" : "outline"}>
              Payment: {order.paymentStatus}
            </Badge>
            <Button variant="secondary" size="sm" onClick={() => void downloadInvoice()}>
              <Download aria-hidden="true" className="size-4" />
              Download invoice
            </Button>
            <ButtonLink
              href={`/account/orders/${encodeURIComponent(order._id)}/invoice`}
              variant="tertiary"
              size="sm"
            >
              View invoice
            </ButtonLink>
            {canCancel ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setReason("");
                  setAction({ type: "cancel" });
                }}
              >
                Cancel order
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div className="space-y-6">
            <Card padding="md">
              <h2 className="text-h3">Items</h2>
              <ul className="mt-5 divide-y divide-line">
                {order.items.map((item) => {
                  const fallbackImage = getFallbackProductImage(item);
                  const image = resolveImage(item.image) || fallbackImage;
                  return (
                    <li
                      key={item._id}
                      className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0"
                    >
                      <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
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
                        <p className="text-label-md font-medium text-ink">{item.name}</p>
                        <p className="mt-1 text-body-sm text-subtle">
                          {[item.size, item.color].filter(Boolean).join(" / ") || "Standard"} · Qty{" "}
                          {item.quantity}
                        </p>
                        {item.variantSku ? (
                          <p className="text-body-sm text-subtle">SKU {item.variantSku}</p>
                        ) : null}
                        {item.returnStatus ? (
                          <Badge variant="outline" className="mt-2">
                            Return: {item.returnStatus}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="font-medium tabular-nums">{money(item.total)}</p>
                      {!item.returnStatus && !["Cancelled", "Refunded"].includes(order.status) ? (
                        <Button
                          variant="tertiary"
                          size="sm"
                          onClick={() => {
                            setReason("");
                            setDescription("");
                            setReturnImages([]);
                            setAction({ type: "return", item });
                          }}
                        >
                          <RotateCcw aria-hidden="true" className="size-4" />
                          Request return
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card padding="md">
              <h2 className="text-h3">Delivery tracking</h2>
              <OrderTracking order={order} />
            </Card>
          </div>

          <div className="space-y-6">
            <Card padding="md">
              <h2 className="text-h3">Summary</h2>
              <dl className="mt-5 space-y-3 text-body">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="tabular-nums">{money(order.subtotal)}</dd>
                </div>
                {Number(order.discount) > 0 ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Discount</dt>
                    <dd className="tabular-nums text-success">−{money(order.discount)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Shipping</dt>
                  <dd className="tabular-nums">{money(order.shippingCharges)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Tax</dt>
                  <dd className="tabular-nums">{money(order.taxBreakdown?.total ?? 0)}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-line pt-4 text-label-lg font-medium">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{money(order.total)}</dd>
                </div>
              </dl>
              <p className="mt-4 text-body-sm text-subtle">
                Paid via {order.paymentMethod.replace("-", " ")}
              </p>
              {order.payments?.length ? (
                <p className="mt-1 text-body-sm text-subtle">
                  Latest payment: {order.payments[order.payments.length - 1]?.status}
                </p>
              ) : null}
            </Card>

            <Card padding="md" className="space-y-6">
              <AddressBlock title="Shipping address" address={order.shippingAddress} />
              <div className="border-t border-line pt-5">
                <AddressBlock title="Billing address" address={order.billingAddress} />
              </div>
            </Card>
          </div>
        </div>

        <Modal
          open={Boolean(action)}
          onClose={() => setAction(null)}
          title={action?.type === "return" ? "Request a return" : "Cancel order"}
          description={
            action?.type === "return" ? `For ${action.item.name}` : `Order ${order.orderNumber}`
          }
          footer={
            <>
              <Button variant="secondary" onClick={() => setAction(null)}>
                Keep order
              </Button>
              <Button
                variant={action?.type === "cancel" ? "danger" : "primary"}
                disabled={submitting}
                onClick={() => void submitAction()}
              >
                {submitting
                  ? "Submitting…"
                  : action?.type === "return"
                    ? "Submit request"
                    : "Cancel order"}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <FormField id="action-reason" label="Reason" required>
              {(field) => (
                <Input
                  {...field}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  required
                />
              )}
            </FormField>
            {action?.type === "return" ? (
              <>
                <FormField id="action-description" label="Details">
                  {(field) => (
                    <Textarea
                      {...field}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                    />
                  )}
                </FormField>
                <div className="space-y-2">
                  <span className="block text-label-md text-ink">Photos (optional, up to 3)</span>
                  <div className="rounded-lg border border-dashed border-line-strong bg-section/40 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="return-images"
                        className={`inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-label-sm text-ink transition-colors ${
                          returnImages.length >= 3
                            ? "cursor-not-allowed opacity-50"
                            : "cursor-pointer hover:border-line-strong hover:bg-accent-soft"
                        }`}
                      >
                        <ImagePlus aria-hidden="true" className="size-4" />
                        {returnImages.length >= 3 ? "Maximum 3 photos" : "Upload photos"}
                        <input
                          id="return-images"
                          type="file"
                          accept="image/*"
                          multiple
                          className="sr-only"
                          disabled={returnImages.length >= 3}
                          onChange={(event) => {
                            const files = [...(event.target.files ?? [])].slice(
                              0,
                              Math.max(0, 3 - returnImages.length),
                            );
                            void Promise.all(
                              files.map(
                                (file) =>
                                  new Promise((resolve, reject) => {
                                    const reader = new FileReader();
                                    reader.onload = () => resolve(String(reader.result));
                                    reader.onerror = () =>
                                      reject(new Error(`Could not read ${file.name}`));
                                    reader.readAsDataURL(file);
                                  }),
                              ),
                            )
                              .then((encoded) =>
                                setReturnImages((current) => [...current, ...encoded].slice(0, 3)),
                              )
                              .catch(() => setReturnImages((current) => current));
                            event.target.value = "";
                          }}
                        />
                      </label>
                      <span className="text-body-sm text-subtle">
                        {returnImages.length}/3 added
                      </span>
                    </div>
                  </div>
                  {returnImages.length ? (
                    <div className="flex flex-wrap gap-2">
                      {returnImages.map((image, index) => (
                        <div key={index} className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={image}
                            alt={`Return attachment ${index + 1}`}
                            className="size-16 rounded-md object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setReturnImages((current) =>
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
              </>
            ) : null}
          </div>
        </Modal>
      </div>
    </div>
  );
}
