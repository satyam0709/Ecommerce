"use client";
import { PackageCheck, RefreshCw, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { ResourceManager } from "@/components/admin/ResourceManager";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiList, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { shortDate, titleCase } from "@/lib/format";
const SHIPMENT_STATUSES = [
  "ready",
  "shipped",
  "in-transit",
  "out-for-delivery",
  "delivered",
  "failed",
];
const emptyForm = {
  orderId: "",
  shippingMethodId: "",
  courierName: "",
  trackingNumber: "",
  trackingUrl: "",
  status: "ready",
  note: "",
};
const methodFields = [
  {
    section: "Basics",
    name: "name",
    label: "Name",
    required: true,
    wide: true,
    placeholder: "Standard delivery",
  },
  { section: "Basics", name: "description", label: "Description", kind: "textarea", table: false },
  { section: "Pricing & delivery", name: "price", label: "Price", kind: "number", placeholder: "49" },
  {
    section: "Pricing & delivery",
    name: "freeAbove",
    label: "Free above",
    kind: "number",
    placeholder: "999",
    table: false,
  },
  {
    section: "Pricing & delivery",
    name: "estimatedDays",
    label: "Estimated days",
    placeholder: "3-5 days",
    table: false,
  },
  {
    section: "Pricing & delivery",
    name: "provider",
    label: "Provider",
    placeholder: "self",
    table: false,
  },
  {
    section: "Coverage & tracking",
    name: "locations",
    label: "Locations",
    kind: "json",
    hint: 'JSON array or comma-separated locations, e.g. ["Delhi", "Mumbai"]',
    transform: toList,
    table: false,
  },
  {
    section: "Coverage & tracking",
    name: "pincodes",
    label: "Pincodes",
    kind: "json",
    hint: 'JSON array or comma-separated pincodes, e.g. ["110001"]',
    transform: toList,
    table: false,
  },
  {
    section: "Coverage & tracking",
    name: "trackingUrlTemplate",
    label: "Tracking URL template",
    wide: true,
    hint: "Use {trackingNumber} as a placeholder.",
    table: false,
  },
  {
    section: "Visibility",
    name: "displayOrder",
    label: "Display order",
    kind: "number",
    table: false,
  },
  { section: "Visibility", name: "isActive", label: "Active", kind: "boolean" },
];
const tableHead = "px-4 py-3 font-medium";
const tableCell = "px-4 py-3 align-top";
function toList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value !== "string" || !value.trim()) {
    return [];
  }
  const trimmed = value.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      // Fall back to comma-separated values.
    }
  }
  return trimmed
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}
function isShipmentArray(value) {
  return (
    Array.isArray(value) &&
    value.every((item) => item !== null && typeof item === "object" && !Array.isArray(item))
  );
}
function orderInfo(order) {
  if (typeof order === "string") {
    return { id: order, label: order.slice(0, 8), customer: "" };
  }
  const customer = order?.customer;
  const customerText =
    typeof customer === "string" ? customer : (customer?.name ?? customer?.email ?? "");
  return {
    id: String(order?._id ?? ""),
    label: order?.orderNumber || String(order?._id ?? "").slice(0, 8) || "Order",
    customer: customerText,
  };
}
function statusVariant(status) {
  if (status === "delivered") {
    return "success";
  }
  if (status === "failed") {
    return "danger";
  }
  if (status === "ready") {
    return "outline";
  }
  return "warning";
}
export default function AdminShippingPage() {
  const { toast } = useToast();
  const [shipments, setShipments] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const loadShipments = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const result = await apiList(`/shipping/shipments?page=${page}&limit=20`);
      setShipments(isShipmentArray(result.items) ? result.items : []);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      toast({
        title: "Could not load shipments",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [page, toast]);
  useEffect(() => {
    queueMicrotask(() => void loadShipments());
  }, [loadShipments, refreshKey]);
  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setForm(emptyForm);
  };
  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };
  const openEdit = (shipment) => {
    const info = orderInfo(shipment.orderId);
    setEditing(shipment);
    setModalOpen(true);
    setForm({
      orderId: info.id,
      shippingMethodId: String(shipment.shippingMethodId ?? ""),
      courierName: String(shipment.courierName ?? ""),
      trackingNumber: String(shipment.trackingNumber ?? ""),
      trackingUrl: String(shipment.trackingUrl ?? ""),
      status: shipment.status ?? "ready",
      note: "",
    });
  };
  const saveShipment = async () => {
    setSaving(true);
    try {
      if (editing?._id) {
        await apiPatch(`/shipping/shipments/${encodeURIComponent(String(editing._id))}`, {
          status: form.status,
          courierName: form.courierName,
          trackingNumber: form.trackingNumber,
          trackingUrl: form.trackingUrl,
          note: form.note,
        });
      } else {
        await apiPost("/shipping/shipments", {
          orderId: form.orderId,
          ...(form.shippingMethodId ? { shippingMethodId: form.shippingMethodId } : {}),
          courierName: form.courierName,
          trackingNumber: form.trackingNumber,
          trackingUrl: form.trackingUrl,
          status: form.status,
        });
      }
      toast({ title: editing ? "Shipment updated" : "Shipment created", variant: "success" });
      closeModal();
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({ title: "Save failed", description: errorMessage(error), variant: "error" });
    } finally {
      setSaving(false);
    }
  };
  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="System"
        title="Shipping"
        description="Manage delivery methods and track shipments for placed orders."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
            <RefreshCw aria-hidden="true" className="size-4" /> Refresh
          </Button>
        }
      />

      <section className="space-y-4">
        <ResourceManager
          endpoint="/shipping/methods"
          title="Shipping methods"
          description="Define pricing, delivery estimates, and supported locations."
          fields={methodFields}
          defaultValues={{
            price: 0,
            freeAbove: 0,
            provider: "self",
            locations: [],
            pincodes: [],
            isActive: true,
            displayOrder: 0,
          }}
          searchPlaceholder="Search methods…"
        />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-h3">Shipments</h2>
            <p className="text-body-sm text-muted">
              {total} recorded shipment{total === 1 ? "" : "s"}
            </p>
          </div>
          <Button size="sm" onClick={openCreate}>
            <Plus aria-hidden="true" className="size-4" /> Add shipment
          </Button>
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className={tableHead}>Order</th>
                  <th className={tableHead}>Courier</th>
                  <th className={tableHead}>Tracking</th>
                  <th className={tableHead}>Status</th>
                  <th className={tableHead}>Created</th>
                  <th className={`${tableHead} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted">
                      Loading shipments…
                    </td>
                  </tr>
                ) : shipments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted">
                      No shipments found.
                    </td>
                  </tr>
                ) : (
                  shipments.map((shipment, index) => {
                    const info = orderInfo(shipment.orderId);
                    const status = shipment.status ?? "ready";
                    const lastEvent = shipment.events?.[shipment.events.length - 1];
                    return (
                      <tr
                        key={String(shipment._id ?? index)}
                        className="border-t border-line hover:bg-accent-soft/40"
                      >
                        <td className={tableCell}>
                          <p className="font-medium">{info.label}</p>
                          <p className="text-body-sm text-subtle">{info.customer || "—"}</p>
                        </td>
                        <td className={tableCell}>{shipment.courierName || "—"}</td>
                        <td className={tableCell}>
                          {shipment.trackingUrl ? (
                            <a
                              href={shipment.trackingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-accent hover:underline"
                            >
                              {shipment.trackingNumber || "Track"}
                            </a>
                          ) : (
                            shipment.trackingNumber || "—"
                          )}
                          {lastEvent?.note ? (
                            <p className="text-body-sm text-subtle">{lastEvent.note}</p>
                          ) : null}
                        </td>
                        <td className={tableCell}>
                          <Badge variant={statusVariant(status)}>{titleCase(status)}</Badge>
                        </td>
                        <td className={`${tableCell} text-muted`}>
                          {shortDate(shipment.createdAt)}
                        </td>
                        <td className={`${tableCell} text-right`}>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(shipment)}>
                            <PackageCheck aria-hidden="true" className="size-4" /> Update
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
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
      </section>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? "Update shipment" : "Add shipment"}
        description={
          editing
            ? "Change tracking details or move the shipment to a new status."
            : "Create a shipment for an existing order."
        }
        footer={
          <>
            <Button variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button
              disabled={saving || (!editing && !form.orderId.trim())}
              onClick={() => void saveShipment()}
            >
              {saving ? "Saving…" : "Save shipment"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="shipment-order" className="block text-label-md text-ink">
              Order ID <span className="text-danger">*</span>
            </label>
            <Input
              id="shipment-order"
              value={form.orderId}
              disabled={editing !== null}
              placeholder="Paste the order ID"
              onChange={(event) => updateField("orderId", event.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="shipment-method" className="block text-label-md text-ink">
              Shipping method ID
            </label>
            <Input
              id="shipment-method"
              value={form.shippingMethodId}
              disabled={editing !== null}
              placeholder="Optional"
              onChange={(event) => updateField("shippingMethodId", event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="shipment-courier" className="block text-label-md text-ink">
              Courier
            </label>
            <Input
              id="shipment-courier"
              value={form.courierName}
              onChange={(event) => updateField("courierName", event.target.value)}
              placeholder="Delhivery"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="shipment-tracking" className="block text-label-md text-ink">
              Tracking number
            </label>
            <Input
              id="shipment-tracking"
              value={form.trackingNumber}
              onChange={(event) => updateField("trackingNumber", event.target.value)}
              placeholder="Track-123"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="shipment-url" className="block text-label-md text-ink">
              Tracking URL
            </label>
            <Input
              id="shipment-url"
              value={form.trackingUrl}
              onChange={(event) => updateField("trackingUrl", event.target.value)}
              placeholder="https://…"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="shipment-status" className="block text-label-md text-ink">
              Status
            </label>
            <Select
              id="shipment-status"
              value={form.status}
              onChange={(event) => updateField("status", event.target.value)}
            >
              {SHIPMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {titleCase(status)}
                </option>
              ))}
            </Select>
          </div>
          {editing ? (
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="shipment-note" className="block text-label-md text-ink">
                Status note
              </label>
              <Textarea
                id="shipment-note"
                rows={3}
                value={form.note}
                onChange={(event) => updateField("note", event.target.value)}
                placeholder="Optional note for the tracking timeline"
              />
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
