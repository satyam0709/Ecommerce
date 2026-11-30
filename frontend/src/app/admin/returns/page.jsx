/* eslint-disable @next/next/no-img-element */
"use client";
import { Eye } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiList, apiPatch, errorMessage } from "@/lib/api";
import { money, shortDate } from "@/lib/format";
const returnTransitions = {
  requested: ["requested", "approved", "rejected"],
  approved: ["approved", "received", "rejected"],
  received: ["received", "inspected", "rejected"],
  inspected: ["inspected", "refunded", "replaced"],
  "refund-pending": ["refund-pending"],
  refunded: ["refunded"],
  rejected: ["rejected"],
  replaced: ["replaced"],
};
const returnStatusFilters = [
  "requested",
  "approved",
  "rejected",
  "received",
  "inspected",
  "refund-pending",
  "refunded",
  "replaced",
];
function orderLabel(value) {
  if (!value) {
    return "—";
  }
  if (typeof value === "string") {
    return value;
  }
  return value.orderNumber ?? "Order";
}
function productLabel(value) {
  if (!value) {
    return "—";
  }
  if (typeof value === "string") {
    return value;
  }
  return value.name ?? "Product";
}
function statusVariant(status) {
  if (["approved", "received", "inspected", "refunded", "replaced"].includes(status ?? "")) {
    return "success";
  }
  if (status === "refund-pending") {
    return "warning";
  }
  if (["rejected"].includes(status ?? "")) {
    return "danger";
  }
  return "outline";
}
export default function AdminReturnsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selected, setSelected] = useState(null);
  const [newStatus, setNewStatus] = useState("approved");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ all: "true", page: String(page), limit: "20" });
      if (status) {
        params.set("status", status);
      }
      const result = await apiList(`/returns?${params.toString()}`);
      setRows(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      toast({
        title: "Could not load returns",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [page, status, toast]);
  useEffect(() => {
    void load();
  }, [load, refreshKey]);
  const openReturn = (record) => {
    setSelected(record);
    setNewStatus(record.status ?? "requested");
    setNote("");
  };
  const saveReturn = async () => {
    if (!selected) {
      return;
    }
    setSaving(true);
    try {
      await apiPatch(`/returns/${selected._id}`, {
        status: newStatus,
        note,
      });
      toast({ title: "Return request updated", variant: "success" });
      setSelected(null);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({
        title: "Could not update return",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };
  const availableStatuses = returnTransitions[selected?.status] ?? [
    selected?.status ?? "requested",
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales"
        title="Returns"
        description="Review return and exchange requests and record refund decisions."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
            Refresh
          </Button>
        }
      />

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <Select
            aria-label="Return status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="min-w-52"
          >
            <option value="">All statuses</option>
            {returnStatusFilters.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
          <p className="text-body-sm text-muted">
            {total} request{total === 1 ? "" : "s"}
          </p>
        </div>

        {loading ? (
          <p className="p-6 text-body text-muted">Loading returns…</p>
        ) : rows.length === 0 ? (
          <EmptyState
            className="m-6"
            title="No return requests"
            description="Customer return and exchange requests will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Requested</th>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Refund</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((record) => (
                  <tr key={record._id} className="border-t border-line hover:bg-accent-soft/40">
                    <td className="px-4 py-3 text-muted">{shortDate(record.createdAt)}</td>
                    <td className="px-4 py-3">{orderLabel(record.orderId)}</td>
                    <td className="px-4 py-3">{productLabel(record.productId)}</td>
                    <td className="px-4 py-3 capitalize text-muted">{record.type ?? "return"}</td>
                    <td className="px-4 py-3">{money(record.refundAmount)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(record.status)}>{record.status ?? "—"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openReturn(record)}
                        aria-label="View return request"
                      >
                        <Eye aria-hidden="true" className="size-4" />
                      </Button>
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

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title="Return request"
        description={
          selected
            ? `${orderLabel(selected.orderId)} · ${productLabel(selected.productId)}`
            : undefined
        }
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button
              disabled={saving || availableStatuses.length === 1}
              onClick={() => void saveReturn()}
            >
              {saving ? "Saving…" : "Save decision"}
            </Button>
          </>
        }
      >
        {selected ? (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-md border border-line bg-accent-soft/40 p-4 sm:grid-cols-2">
              <div>
                <p className="text-label-sm uppercase tracking-wide text-muted">Reason</p>
                <p className="text-body text-ink">{selected.reason ?? "—"}</p>
              </div>
              <div>
                <p className="text-label-sm uppercase tracking-wide text-muted">Current status</p>
                <Badge variant={statusVariant(selected.status)}>{selected.status ?? "—"}</Badge>
              </div>
              <div className="sm:col-span-2">
                <p className="text-label-sm uppercase tracking-wide text-muted">Description</p>
                <p className="text-body-sm text-muted">
                  {selected.description || "No additional description."}
                </p>
              </div>
            </div>

            {(selected.images ?? []).length > 0 ? (
              <div>
                <p className="mb-2 text-label-md text-ink">Customer photos</p>
                <div className="flex flex-wrap gap-2">
                  {(selected.images ?? []).map((image, index) => (
                    <img
                      key={index}
                      src={image}
                      alt={`Return evidence ${index + 1}`}
                      className="size-20 rounded-md border border-line object-cover"
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {(selected.history ?? []).length > 0 ? (
              <div>
                <p className="mb-2 text-label-md text-ink">History</p>
                <ul className="max-h-32 space-y-1 overflow-y-auto text-body-sm text-muted">
                  {(selected.history ?? []).map((entry, index) => (
                    <li key={index}>
                      <span className="text-ink">{entry.status ?? "Update"}</span>
                      {entry.note ? ` — ${entry.note}` : ""}
                      {entry.by ? ` (${entry.by})` : ""} · {shortDate(entry.at)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="return-status" className="block text-label-md text-ink">
                  New status
                </label>
                <Select
                  id="return-status"
                  value={newStatus}
                  disabled={availableStatuses.length === 1}
                  onChange={(event) => setNewStatus(event.target.value)}
                >
                  {availableStatuses.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              </div>
              <p className="text-body-sm text-muted">
                Refund amounts are calculated from the inspected order item and verified payment.
              </p>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="return-note" className="block text-label-md text-ink">
                  Note
                </label>
                <Textarea
                  id="return-note"
                  rows={3}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Decision notes for the customer record"
                />
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
