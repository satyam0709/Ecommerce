"use client";
import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { apiList } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, shortDate } from "@/lib/format";
const RETURN_STATUSES = [
  "requested",
  "approved",
  "rejected",
  "received",
  "inspected",
  "refunded",
  "replaced",
];
function label(value) {
  if (typeof value === "string") return value;
  return value.orderNumber ?? value.name ?? value._id;
}
export default function ReturnsPage() {
  const router = useRouter();
  const { user, ready } = useAuth();
  const [returns, setReturns] = useState([]);
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (ready && !user) router.replace("/login?next=/account/returns");
  }, [ready, user, router]);
  useEffect(() => {
    if (!ready || !user) return;
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        setLoading(true);
        const path = `/returns?limit=50${status !== "all" ? `&status=${encodeURIComponent(status)}` : ""}`;
        try {
          const result = await apiList(path);
          if (!cancelled) setReturns(result.items);
        } catch {
          if (!cancelled) setReturns([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [ready, user, status]);
  if (!ready)
    return (
      <Container className="py-20 text-center text-body text-muted">Loading returns…</Container>
    );
  if (!user) return null;
  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Aftercare</p>
            <h1 className="mt-2 text-h1 font-medium tracking-tight">Returns &amp; refunds</h1>
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="return-status" className="text-body-sm text-muted">
              Status
            </label>
            <Select
              id="return-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="w-44"
            >
              <option value="all">All requests</option>
              {RETURN_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4" aria-busy="true">
            {[0, 1].map((index) => (
              <div
                key={index}
                className="h-40 animate-pulse rounded-lg border border-line bg-section"
              />
            ))}
          </div>
        ) : returns.length ? (
          <div className="space-y-5">
            {returns.map((request) => {
              const orderId =
                typeof request.orderId === "string" ? request.orderId : request.orderId._id;
              return (
                <Card key={request._id} interactive padding="md">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                    <div>
                      <p className="text-body-sm text-subtle">
                        Return #{request._id.slice(-8).toUpperCase()}
                      </p>
                      <p className="mt-1 text-label-md font-medium text-ink">
                        {label(request.productId)}
                      </p>
                      <p className="mt-1 text-body-sm text-muted">
                        Order{" "}
                        <Link
                          href={`/account/orders/${orderId}`}
                          className="text-accent underline underline-offset-4"
                        >
                          {label(request.orderId)}
                        </Link>
                        {" · "}Requested {shortDate(request.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          request.status === "refunded"
                            ? "success"
                            : request.status === "rejected"
                              ? "danger"
                              : "outline"
                        }
                      >
                        {request.status}
                      </Badge>
                      <span className="text-label-md font-medium">
                        {money(request.refundAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-6 md:grid-cols-2">
                    <div>
                      <p className="text-label-md font-medium text-ink">Reason</p>
                      <p className="mt-1 text-body text-muted">{request.reason}</p>
                      {request.description ? (
                        <p className="mt-2 text-body text-muted">{request.description}</p>
                      ) : null}
                    </div>
                    <div>
                      <p className="text-label-md font-medium text-ink">Progress</p>
                      <ol className="mt-2 space-y-2">
                        {(request.history ?? []).map((entry, index) => (
                          <li
                            key={`${entry._id ?? entry.status}-${index}`}
                            className="text-body-sm text-muted"
                          >
                            <span className="font-medium text-ink">{entry.status}</span>
                            {" · "}
                            {shortDate(entry.at)}
                            {entry.note ? ` · ${entry.note}` : ""}
                          </li>
                        ))}
                        {!request.history?.length ? (
                          <li className="text-body-sm text-muted">Awaiting review</li>
                        ) : null}
                      </ol>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<RotateCcw aria-hidden="true" className="size-8" />}
            title={status === "all" ? "No return requests" : `No ${status} requests`}
            description="If something is not right with an order, open the order and request a return."
            action={<ButtonLink href="/account/orders">View your orders</ButtonLink>}
          />
        )}
      </Container>
    </div>
  );
}
