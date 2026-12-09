"use client";
import { Download, Eye, Mail, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiList, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { ORDER_STATUSES, money, shortDate } from "@/lib/format";
import { useSocketEvent } from "@/lib/realtime";
const paymentStatuses = [
  { label: "Pending", value: "pending" },
  { label: "Paid", value: "paid" },
  { label: "Failed", value: "failed" },
  { label: "Refunded", value: "refunded" },
  { label: "Partially refunded", value: "partially-refunded" },
];
function statusVariant(status) {
  const value = (status ?? "").toLowerCase();
  if (["delivered", "paid", "captured", "refunded"].includes(value)) {
    return "success";
  }
  if (["cancelled", "failed", "rejected"].includes(value)) {
    return "danger";
  }
  return "outline";
}
export default function AdminOrdersPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [newStatus, setNewStatus] = useState(ORDER_STATUSES[0] ?? "Order Placed");
  const [statusNote, setStatusNote] = useState("");
  const [trackingLocation, setTrackingLocation] = useState("");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ all: "true", page: String(page), limit: "20" });
      if (search) {
        params.set("search", search);
        params.set("customer", search);
      }
      if (status) {
        params.set("status", status);
      }
      if (paymentStatus) {
        params.set("paymentStatus", paymentStatus);
      }
      if (from) {
        params.set("from", from);
      }
      if (to) {
        params.set("to", to);
      }
      const result = await apiList(`/orders?${params.toString()}`);
      setRows(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      toast({ title: "Could not load orders", description: errorMessage(error), variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [page, search, status, paymentStatus, from, to, toast]);
  useEffect(() => {
    void load();
  }, [load, refreshKey]);
  const refreshDetail = useCallback(async (id) => {
    const order = await apiGet(`/orders/${id}`);
    setDetail(order);
    return order;
  }, []);
  const openOrder = useCallback(
    async (id) => {
      setSelectedId(id);
      setDetail(null);
      setStatusNote("");
      setTrackingLocation("");
      setNote("");
      setDetailLoading(true);
      try {
        const order = await refreshDetail(id);
        setNewStatus(order.status ?? ORDER_STATUSES[0] ?? "Order Placed");
        setCourierName(order.courierName ?? "");
        setTrackingNumber(order.trackingNumber ?? "");
        setTrackingUrl(order.trackingUrl ?? "");
      } catch (error) {
        toast({
          title: "Could not load order",
          description: errorMessage(error),
          variant: "error",
        });
      } finally {
        setDetailLoading(false);
      }
    },
    [refreshDetail, toast],
  );
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const nextStatus = sp.get("status");
    const nextSearch = sp.get("search");
    const nextOrderId = sp.get("orderId");
    if (nextStatus) setStatus(nextStatus);
    if (nextSearch) setSearch(nextSearch);
    if (nextOrderId) void openOrder(nextOrderId);
  }, [openOrder]);
  useSocketEvent(
    "order:status",
    (payload) => {
      setRefreshKey((key) => key + 1);
      if (selectedId && String(payload?.orderId) === String(selectedId)) {
        void refreshDetail(selectedId).catch((error) =>
          toast({
            title: "Could not refresh order tracking",
            description: errorMessage(error),
            variant: "error",
          }),
        );
      }
    },
    { enabled: true },
  );
  const saveStatus = async () => {
    if (!selectedId || !newStatus) {
      return;
    }
    setBusy(true);
    try {
      await apiPatch(`/orders/${selectedId}/status`, {
        status: newStatus,
        note: statusNote,
        ...(newStatus === "Cancelled" || newStatus === "Refunded"
          ? {}
          : {
              location: trackingLocation,
              courierName,
              trackingNumber,
              trackingUrl,
            }),
      });
      toast({ title: "Order status updated", variant: "success" });
      await refreshDetail(selectedId);
      setStatusNote("");
      setTrackingLocation("");
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({
        title: "Could not update status",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };
  const addNote = async () => {
    if (!selectedId || !note.trim()) {
      return;
    }
    setBusy(true);
    try {
      const notes = await apiPatch(`/orders/${selectedId}/notes`, { note: note.trim() });
      setDetail((current) => (current ? { ...current, internalNotes: notes } : current));
      setNote("");
      toast({ title: "Note added", variant: "success" });
    } catch (error) {
      toast({ title: "Could not add note", description: errorMessage(error), variant: "error" });
    } finally {
      setBusy(false);
    }
  };
  const downloadInvoice = async (id) => {
    try {
      const blob = await apiGet(`/orders/${id}/invoice.pdf`, { raw: true });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `invoice-${id}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: "Invoice download failed",
        description: errorMessage(error),
        variant: "error",
      });
    }
  };
  const emailInvoice = async (id) => {
    setBusy(true);
    try {
      await apiPost(`/orders/${id}/invoice/email`);
      toast({ title: "Invoice emailed to the customer", variant: "success" });
    } catch (error) {
      toast({
        title: "Could not email invoice",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };
  const refundOrder = async () => {
    if (!selectedId || !detail) {
      return;
    }
    if (
      !window.confirm(
        `Record a full refund of ${money(detail.total)} for ${detail.orderNumber ?? "this order"}?`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await apiPost("/payments/refund", {
        orderId: selectedId,
        reason: "Refund issued from admin order details",
      });
      toast({ title: "Refund recorded", variant: "success" });
      await refreshDetail(selectedId);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({
        title: "Could not record refund",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales"
        title="Orders"
        description="Track orders, update fulfilment status, manage notes and issue refunds."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
            Refresh
          </Button>
        }
      />

      <Card padding="none" className="overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by customer email…"
          />
          <Select
            aria-label="Order status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All order statuses</option>
            {ORDER_STATUSES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Payment status"
            value={paymentStatus}
            onChange={(event) => {
              setPaymentStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All payment statuses</option>
            {paymentStatuses.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Input
            aria-label="From date"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
          <Input
            aria-label="To date"
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>

        {loading ? (
          <p className="p-6 text-body text-muted">Loading orders…</p>
        ) : rows.length === 0 ? (
          <EmptyState
            className="m-6"
            title="No orders found"
            description="Try adjusting the filters above."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => (
                  <tr key={order._id} className="border-t border-line hover:bg-accent-soft/40">
                    <td className="px-4 py-3 font-medium text-ink">
                      {order.orderNumber ?? order._id}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block">{order.customer?.name ?? "Guest"}</span>
                      <span className="block text-body-sm text-muted">
                        {order.customer?.email ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted">{shortDate(order.createdAt)}</td>
                    <td className="px-4 py-3">{money(order.total)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(order.paymentStatus)}>
                        {order.paymentStatus ?? "—"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(order.status)}>{order.status ?? "—"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void openOrder(order._id)}
                        aria-label={`View order ${order.orderNumber ?? order._id}`}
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
            {total} order{total === 1 ? "" : "s"} · Page {page} of {totalPages}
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
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        title={detail ? `Order ${detail.orderNumber ?? detail._id}` : "Order details"}
        description={detail ? `Placed ${shortDate(detail.createdAt)}` : undefined}
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setSelectedId(null)}>
            Close
          </Button>
        }
      >
        {detailLoading || !detail ? (
          <p className="text-body text-muted">Loading order details…</p>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 rounded-md border border-line bg-accent-soft/40 p-4 sm:grid-cols-2">
              <div>
                <p className="text-label-sm uppercase tracking-wide text-muted">Customer</p>
                <p className="text-body text-ink">{detail.customer?.name ?? "Guest"}</p>
                <p className="text-body-sm text-muted">{detail.customer?.email ?? "—"}</p>
                <p className="text-body-sm text-muted">{detail.customer?.mobile ?? "—"}</p>
              </div>
              <div>
                <p className="text-label-sm uppercase tracking-wide text-muted">Summary</p>
                <p className="text-body text-ink">
                  {detail.paymentMethod ?? "—"} · {detail.paymentStatus ?? "—"}
                </p>
                <p className="text-body-sm text-muted">
                  Subtotal {money(detail.subtotal)} · Discount {money(detail.discount)} · Shipping{" "}
                  {money(detail.shippingCharges)}
                </p>
                <p className="text-label-md text-ink">Total {money(detail.total)}</p>
              </div>
              {detail.shippingAddress ? (
                <div className="sm:col-span-2">
                  <p className="text-label-sm uppercase tracking-wide text-muted">
                    Shipping address
                  </p>
                  <p className="text-body-sm text-muted">
                    {[
                      detail.shippingAddress.line1,
                      detail.shippingAddress.city,
                      detail.shippingAddress.state,
                      detail.shippingAddress.postalCode,
                    ]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </p>
                </div>
              ) : null}
              {detail.trackingNumber ? (
                <div className="sm:col-span-2">
                  <p className="text-label-sm uppercase tracking-wide text-muted">Tracking</p>
                  <p className="text-body-sm text-muted">
                    {detail.courierName ?? "Courier"} · {detail.trackingNumber}
                  </p>
                  {detail.trackingUrl?.startsWith("https://") ? (
                    <a
                      href={detail.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex text-body-sm font-medium text-accent underline underline-offset-2"
                    >
                      Open courier tracking
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div>
              <h3 className="mb-2 text-label-md text-ink">Items</h3>
              {(detail.items ?? []).length === 0 ? (
                <p className="text-body-sm text-muted">No items recorded.</p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-line">
                  <table className="w-full min-w-[480px] border-collapse text-left text-body-sm">
                    <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                      <tr>
                        <th className="px-3 py-2 font-medium">Item</th>
                        <th className="px-3 py-2 font-medium">Variant</th>
                        <th className="px-3 py-2 font-medium">Qty</th>
                        <th className="px-3 py-2 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detail.items ?? []).map((item, index) => (
                        <tr key={item._id ?? index} className="border-t border-line">
                          <td className="px-3 py-2">{item.name ?? "Item"}</td>
                          <td className="px-3 py-2 text-muted">
                            {[item.size, item.color, item.variantSku || item.sku]
                              .filter(Boolean)
                              .join(" / ") || "—"}
                          </td>
                          <td className="px-3 py-2">{item.quantity ?? 0}</td>
                          <td className="px-3 py-2 text-right">{money(item.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="order-status" className="block text-label-md text-ink">
                  Order status
                </label>
                <Select
                  id="order-status"
                  value={newStatus}
                  onChange={(event) => setNewStatus(event.target.value)}
                >
                  {ORDER_STATUSES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
                <Input
                  value={statusNote}
                  onChange={(event) => setStatusNote(event.target.value)}
                  aria-label="Customer-visible tracking note"
                  placeholder="Customer-visible update note"
                />
                <Input
                  value={trackingLocation}
                  onChange={(event) => setTrackingLocation(event.target.value)}
                  aria-label="Current shipment location"
                  placeholder="Current location (optional)"
                />
                <Input
                  value={courierName}
                  onChange={(event) => setCourierName(event.target.value)}
                  aria-label="Courier name"
                  placeholder="Courier name"
                />
                <Input
                  value={trackingNumber}
                  onChange={(event) => setTrackingNumber(event.target.value)}
                  aria-label="Tracking number"
                  placeholder="Tracking number"
                />
                <Input
                  value={trackingUrl}
                  onChange={(event) => setTrackingUrl(event.target.value)}
                  aria-label="Secure courier tracking URL"
                  type="url"
                  placeholder="HTTPS courier tracking URL"
                />
                <Button size="sm" disabled={busy} onClick={() => void saveStatus()}>
                  Save status
                </Button>
              </div>
              <div className="space-y-2">
                <p className="text-label-md text-ink">Internal notes</p>
                {(detail.internalNotes ?? []).length === 0 ? (
                  <p className="text-body-sm text-muted">No internal notes.</p>
                ) : (
                  <ul className="max-h-32 space-y-1 overflow-y-auto text-body-sm text-muted">
                    {(detail.internalNotes ?? []).map((entry, index) => (
                      <li key={index} className="rounded-sm border border-line px-2 py-1">
                        {entry}
                      </li>
                    ))}
                  </ul>
                )}
                <Textarea
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Add an internal note"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || !note.trim()}
                  onClick={() => void addNote()}
                >
                  Add note
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="mb-2 text-label-md text-ink">Payments</h3>
                {(detail.payments ?? []).length === 0 ? (
                  <p className="text-body-sm text-muted">No payment records.</p>
                ) : (
                  <ul className="space-y-2">
                    {(detail.payments ?? []).map((payment, index) => (
                      <li
                        key={payment._id ?? index}
                        className="flex items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-body-sm"
                      >
                        <span>
                          {payment.provider ?? "—"}{" "}
                          <span className="text-muted">({payment.mode ?? "—"})</span>
                        </span>
                        <span className="flex items-center gap-2">
                          {money(payment.amount)}
                          <Badge variant={statusVariant(payment.status)}>
                            {payment.status ?? "—"}
                          </Badge>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-label-md text-ink">Timeline</h3>
                {(detail.timeline ?? []).length === 0 ? (
                  <p className="text-body-sm text-muted">No timeline events.</p>
                ) : (
                  <ol className="max-h-48 space-y-2 overflow-y-auto text-body-sm text-muted">
                    {(detail.timeline ?? []).map((event, index) => (
                      <li key={index} className="border-l-2 border-line pl-3">
                        <span className="text-ink">{event.status ?? "Event"}</span>
                        {event.note ? <span> — {event.note}</span> : null}
                        <span className="block text-body-sm">
                          {shortDate(event.at)}
                          {event.by ? ` · ${event.by}` : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void downloadInvoice(detail._id)}
              >
                <Download aria-hidden="true" className="size-4" /> Download invoice
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => void emailInvoice(detail._id)}
              >
                <Mail aria-hidden="true" className="size-4" /> Email invoice
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={busy || detail.paymentStatus === "refunded"}
                onClick={() => void refundOrder()}
              >
                <RotateCcw aria-hidden="true" className="size-4" /> Refund order
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
