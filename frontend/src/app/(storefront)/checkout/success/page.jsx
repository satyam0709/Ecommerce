"use client";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import { useRealtimeSync } from "@/lib/realtime";

const VERIFIABLE_PROVIDERS = new Set(["razorpay", "stripe", "paypal"]);

function SuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready } = useAuth();
  const { toast } = useToast();
  const orderNumber = searchParams.get("order") ?? searchParams.get("orderNumber") ?? "";
  const orderId = searchParams.get("id") ?? "";
  const providerOrderId =
    searchParams.get("session_id") ??
    searchParams.get("token") ??
    searchParams.get("providerOrderId") ??
    "";
  const mode = searchParams.get("mode") ?? "";
  const provider = searchParams.get("provider") ?? "";
  const showDemoVerification =
    mode === "demo" && VERIFIABLE_PROVIDERS.has(provider) && Boolean(orderId);
  const [order, setOrder] = useState(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login?next=/account/orders");
    }
  }, [ready, user, router]);

  const loadOrder = useCallback(() => {
    if (!ready || !user || !orderId) return () => {};
    let cancelled = false;
    void apiGet(`/orders/${encodeURIComponent(orderId)}`)
      .then((data) => {
        if (!cancelled) setOrder(data);
      })
      .catch(() => {
        // The confirmation still renders even if the order lookup is temporarily unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, ready, user]);

  useEffect(() => loadOrder(), [loadOrder]);
  useRealtimeSync(loadOrder, {
    enabled: Boolean(ready && user && orderId),
    intervalMs: 15000,
    events: ["order:status", "payment:confirmed", "payment:failed"],
  });

  useEffect(() => {
    if (
      !providerOrderId ||
      !orderNumber ||
      !["stripe", "paypal"].includes(provider) ||
      mode === "demo" ||
      !user
    ) {
      return;
    }
    let cancelled = false;
    setVerifying(true);
    void apiPost("/payments/verify", { provider, providerOrderId, orderNumber })
      .then((result) => {
        if (!cancelled) setOrder(result.order);
      })
      .catch((cause) => {
        if (!cancelled) {
          toast({
            title: "Payment is not confirmed yet",
            description: errorMessage(cause),
            variant: "error",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setVerifying(false);
      });
    return () => {
      cancelled = true;
    };
  }, [providerOrderId, orderNumber, provider, mode, user, toast]);

  const simulatePayment = async () => {
    setVerifying(true);
    try {
      const result = await apiPost("/payments/verify", {
        orderId,
        provider,
        providerPaymentId: "demo",
        demo: true,
      });
      setOrder(result.order);
      toast({
        title: "Demo payment verified",
        description: `Payment status: ${result.paymentStatus}`,
        variant: "success",
      });
    } catch (cause) {
      toast({
        title: "Could not verify payment",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setVerifying(false);
    }
  };

  if (!ready) {
    return <div className="py-24 text-center text-body text-muted">Loading confirmation…</div>;
  }

  if (!user) {
    return null;
  }

  return (
    <Container className="py-16 lg:py-24">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <CheckCircle2 aria-hidden="true" className="mx-auto size-14 text-success" />
          <p className="mt-5 text-label-sm tracking-[0.18em] text-subtle uppercase">
            Order confirmed
          </p>
          <h1 className="mt-2 text-h1 font-medium tracking-tight">Thank you for your order</h1>
          <p className="mt-4 text-body-lg text-muted">
            Your order has been placed. A confirmation email is on its way.
          </p>
        </div>

        <Card padding="lg" className="mt-10">
          <dl className="grid gap-5 sm:grid-cols-2">
            <div>
              <dt className="text-body-sm text-subtle">Order number</dt>
              <dd className="mt-1 text-label-lg font-medium text-ink">
                {order?.orderNumber || orderNumber || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-body-sm text-subtle">Payment method</dt>
              <dd className="mt-1 text-label-lg font-medium text-ink capitalize">
                {(order?.paymentMethod || provider)?.replace("-", " ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-body-sm text-subtle">Order status</dt>
              <dd className="mt-1">
                <Badge variant="outline">{order?.status ?? "Order Placed"}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-body-sm text-subtle">Payment status</dt>
              <dd className="mt-1">
                <Badge variant={order?.paymentStatus === "paid" ? "success" : "outline"}>
                  {order?.paymentStatus ?? "pending"}
                </Badge>
              </dd>
            </div>
            {order ? (
              <div className="border-t border-line pt-4 sm:col-span-2">
                <dt className="text-body-sm text-subtle">Order total</dt>
                <dd className="mt-1 text-h3 font-semibold">{money(order.total)}</dd>
              </div>
            ) : null}
          </dl>

          {showDemoVerification ? (
            <div className="mt-6 rounded-md border border-dashed border-line-strong bg-accent-soft/40 p-4">
              <p className="text-body text-muted">
                This gateway is running in demo mode. No real payment was taken. You can simulate a
                successful payment to confirm the order.
              </p>
              <Button
                className="mt-4"
                variant="secondary"
                disabled={verifying}
                onClick={() => void simulatePayment()}
              >
                {verifying ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : null}
                Simulate payment success
              </Button>
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-6">
            <ButtonLink href={orderId ? `/account/orders/${encodeURIComponent(orderId)}` : "/account/orders"}>
              View your order
            </ButtonLink>
            <ButtonLink href="/shop" variant="secondary">
              Continue shopping
            </ButtonLink>
          </div>
        </Card>

        <p className="mt-6 text-center text-body-sm text-muted">
          Need help?{" "}
          <Link href="/contact" className="text-accent underline underline-offset-4">
            Contact us
          </Link>
        </p>
      </div>
    </Container>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense
      fallback={<div className="py-24 text-center text-body text-muted">Loading confirmation…</div>}
    >
      <SuccessContent />
    </Suspense>
  );
}
