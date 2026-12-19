"use client";
import { Package } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getFallbackProductImage, resolveImage } from "@/lib/images";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { OrderTracking } from "@/components/order/OrderTracking";
import { Select } from "@/components/ui/Select";
import { apiList } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, ORDER_STATUSES, shortDate } from "@/lib/format";
import { useSocketEvent } from "@/lib/realtime";
export default function OrdersPage() {
  const { user, ready } = useAuth();
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (ready && !user) window.location.replace("/");
  }, [ready, user]);
  useEffect(() => {
    if (!ready || !user) return;
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        setLoading(true);
        const path = `/orders?limit=50${status !== "all" ? `&status=${encodeURIComponent(status)}` : ""}`;
        try {
          const result = await apiList(path);
          if (!cancelled) setOrders(result.items);
        } catch {
          if (!cancelled) setOrders([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [ready, user, status]);
  useSocketEvent(
    "order:status",
    (payload) => {
      setOrders((current) =>
        current.flatMap((order) => {
          if (String(order._id) !== String(payload?.orderId)) return [order];
          if (status !== "all" && payload.status !== status) return [];
          const timeline = order.timeline ?? [];
          const latestEvent = payload.latestEvent;
          const nextTimeline = latestEvent
            ? [
                ...timeline.filter((event) => String(event.at) !== String(latestEvent.at)),
                latestEvent,
              ]
            : timeline;
          return [
            {
              ...order,
              status: payload.status,
              trackingNumber: payload.trackingNumber,
              courierName: payload.courierName,
              trackingUrl: payload.trackingUrl,
              deliveredAt: payload.deliveredAt,
              timeline: nextTimeline,
            },
          ];
        }),
      );
    },
    { enabled: Boolean(ready && user) },
  );
  if (!ready)
    return (
      <Container className="py-20 text-center text-body text-muted">Loading orders…</Container>
    );
  if (!user) return null;
  return (
    <div className="bg-page py-6 lg:py-10">
      <div className="w-full">
        <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
              Purchase history
            </p>
            <h1 className="mt-1.5 text-h2 font-medium tracking-tight sm:mt-2 sm:text-h1">
              Your orders
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="order-status" className="shrink-0 text-body-sm text-muted">
              Status
            </label>
            <Select
              id="order-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="w-full sm:w-48"
            >
              <option value="all">All orders</option>
              {ORDER_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-lg border border-line bg-section"
              />
            ))}
          </div>
        ) : orders.length ? (
          <div className="space-y-4">
            {orders.map((order) => (
              <Card key={order._id} interactive padding="md">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                  <div>
                    <p className="text-body-sm text-subtle">Order {order.orderNumber}</p>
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
                    <Badge variant="outline">Payment: {order.paymentStatus}</Badge>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    {order.items.slice(0, 4).map((item) => {
                      const fallbackImage = getFallbackProductImage(item);
                      const image = resolveImage(item.image) || fallbackImage;
                      return (
                        <div
                          key={item._id}
                          className="relative size-14 overflow-hidden rounded-lg border border-line bg-surface"
                          title={item.name}
                        >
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
                      );
                    })}
                    <p className="text-body text-muted">
                      {order.items.length} {order.items.length === 1 ? "item" : "items"}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="text-label-lg font-medium">{money(order.total)}</p>
                    <Link
                      href={`/account/orders/${order._id}`}
                      className="text-body-sm font-medium text-accent underline underline-offset-4"
                    >
                      View details
                    </Link>
                  </div>
                </div>
                <OrderTracking order={order} compact />
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Package aria-hidden="true" className="size-8" />}
            title={status === "all" ? "No orders yet" : `No ${status.toLowerCase()} orders`}
            description="Orders you place will appear here with their current status."
            action={<ButtonLink href="/shop">Start shopping</ButtonLink>}
          />
        )}
      </div>
    </div>
  );
}
