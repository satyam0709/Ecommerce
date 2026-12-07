"use client";
import { Check, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { apiDelete, apiList, apiPatch, errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/format";
import { useRealtimeSync } from "@/lib/realtime";
function productLabel(value) {
  if (!value) {
    return "Storefront";
  }
  if (typeof value === "string") {
    return value;
  }
  return value.name ?? "Product";
}
function stars(rating) {
  const count = Math.min(5, Math.max(0, Math.round(Number(rating ?? 0))));
  return "★".repeat(count) + "☆".repeat(5 - count);
}
function statusVariant(status) {
  if (status === "approved") {
    return "success";
  }
  if (status === "rejected") {
    return "danger";
  }
  return "outline";
}
export default function AdminReviewsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("");
  const [productId, setProductId] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ admin: "true", page: String(page), limit: "20" });
      if (status) {
        params.set("status", status);
      }
      if (productId) {
        params.set("productId", productId);
      }
      const result = await apiList(`/reviews?${params.toString()}`);
      setRows(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      toast({
        title: "Could not load reviews",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [status, productId, page, toast]);
  useEffect(() => {
    void load();
  }, [load, refreshKey]);
  useRealtimeSync(load, {
    intervalMs: 15000,
    events: ["review:created", "review:published", "review:removed"],
  });
  const setReviewStatus = async (id, nextStatus) => {
    setBusyId(id);
    try {
      await apiPatch(`/reviews/${id}`, { status: nextStatus });
      toast({ title: `Review ${nextStatus}`, variant: "success" });
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({
        title: "Could not update review",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };
  const removeReview = async (id) => {
    if (!window.confirm("Delete this review permanently?")) {
      return;
    }
    setBusyId(id);
    try {
      await apiDelete(`/reviews/${id}`);
      toast({ title: "Review deleted", variant: "success" });
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({
        title: "Could not delete review",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customers"
        title="Reviews"
        description="Moderate product reviews and keep the storefront feedback trustworthy."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
            Refresh
          </Button>
        }
      />

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <Select
            aria-label="Review status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </Select>
          <Input
            value={productId}
            onChange={(event) => {
              setProductId(event.target.value);
              setPage(1);
            }}
            placeholder="Filter by product ID"
            className="min-w-56"
          />
          <p className="text-body-sm text-muted">
            {total} review{total === 1 ? "" : "s"}
          </p>
        </div>

        {loading ? (
          <p className="p-6 text-body text-muted">Loading reviews…</p>
        ) : rows.length === 0 ? (
          <EmptyState
            className="m-6"
            title="No reviews found"
            description="Submitted reviews will appear here for moderation."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Rating</th>
                  <th className="px-4 py-3 font-medium">Review</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((review) => (
                  <tr
                    key={review._id}
                    className="border-t border-line align-top hover:bg-accent-soft/40"
                  >
                    <td className="px-4 py-3">{productLabel(review.productId)}</td>
                    <td className="px-4 py-3">
                      <span className="block">{review.name ?? "Anonymous"}</span>
                      <span className="block text-body-sm text-muted">{review.email ?? "—"}</span>
                      {review.isVerifiedPurchase ? (
                        <Badge variant="outline">Verified purchase</Badge>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="text-highlight"
                        aria-label={`${review.rating ?? 0} out of 5 stars`}
                      >
                        {stars(review.rating)}
                      </span>
                    </td>
                    <td className="max-w-sm px-4 py-3">
                      <p className="font-medium text-ink">{review.title ?? "—"}</p>
                      <p className="text-body-sm text-muted">{review.comment ?? ""}</p>
                      <p className="text-body-sm text-subtle">{shortDate(review.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(review.status)}>{review.status ?? "—"}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId === review._id || review.status === "approved"}
                          onClick={() => void setReviewStatus(review._id, "approved")}
                          aria-label="Approve review"
                          title="Approve"
                        >
                          <Check aria-hidden="true" className="size-4 text-success" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId === review._id || review.status === "rejected"}
                          onClick={() => void setReviewStatus(review._id, "rejected")}
                          aria-label="Reject review"
                          title="Reject"
                        >
                          <X aria-hidden="true" className="size-4 text-danger" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId === review._id}
                          onClick={() => void removeReview(review._id)}
                          aria-label="Delete review"
                          title="Delete"
                        >
                          <Trash2 aria-hidden="true" className="size-4 text-danger" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line px-4 py-3">
          <p className="text-body-sm text-muted">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
