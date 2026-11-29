"use client";
import { Boxes } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiList, apiPost, errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/format";
const movementTypes = [
  { label: "Stock in", value: "stock-in" },
  { label: "Stock out", value: "stock-out" },
  { label: "Adjustment", value: "adjustment" },
];
function productLabel(value) {
  if (!value) {
    return "—";
  }
  if (typeof value === "string") {
    return value;
  }
  return value.name ?? value.sku ?? "Product";
}
function totalStock(product) {
  if (product.hasVariants) {
    return (product.variants ?? []).reduce((sum, variant) => sum + Number(variant.stock ?? 0), 0);
  }
  return Number(product.stock ?? 0);
}
export default function AdminInventoryPage() {
  const { toast } = useToast();
  const [lowStock, setLowStock] = useState([]);
  const [movements, setMovements] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [productId, setProductId] = useState("");
  const [variantSku, setVariantSku] = useState("");
  const [quantity, setQuantity] = useState("");
  const [type, setType] = useState("adjustment");
  const [reason, setReason] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [low, history, catalogue] = await Promise.all([
        apiGet("/inventory/low-stock"),
        apiList("/inventory?page=1&limit=12"),
        apiList("/products?page=1&limit=200"),
      ]);
      setLowStock(low);
      setMovements(history.items);
      setProducts(catalogue.items);
    } catch (error) {
      toast({
        title: "Could not load inventory",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    void load();
  }, [load]);
  const submitAdjustment = async (event) => {
    event.preventDefault();
    const amount = Number(quantity);
    if (!productId || !Number.isFinite(amount) || amount === 0) {
      toast({ title: "Select a product and enter a non-zero quantity", variant: "error" });
      return;
    }
    setSaving(true);
    try {
      await apiPost("/inventory/adjust", {
        productId,
        variantSku,
        quantity: amount,
        type,
        reason,
      });
      toast({ title: "Stock updated", variant: "success" });
      setAdjustOpen(false);
      setVariantSku("");
      setQuantity("");
      setReason("");
      await load();
    } catch (error) {
      toast({
        title: "Stock adjustment failed",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalog"
        title="Inventory"
        description="Review low-stock products and record stock movements."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setProductId(products[0]?._id ?? "");
              setAdjustOpen(true);
            }}
          >
            <Boxes aria-hidden="true" className="size-4" /> Adjust stock
          </Button>
        }
      />

      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-line p-6">
          <h2 className="text-h3">Low stock</h2>
          <p className="text-body-sm text-muted">Products at or below their low-stock threshold.</p>
        </div>
        {loading ? (
          <p className="p-6 text-body text-muted">Loading…</p>
        ) : lowStock.length === 0 ? (
          <EmptyState
            className="m-6"
            title="All products are well stocked"
            description="Nothing is currently at or below its threshold."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Threshold</th>
                </tr>
              </thead>
              <tbody>
                {lowStock.map((product) => (
                  <tr key={product._id} className="border-t border-line">
                    <td className="px-4 py-3">{product.name ?? "Unnamed product"}</td>
                    <td className="px-4 py-3 text-muted">{product.sku ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Badge variant="sale">{totalStock(product)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-muted">{product.lowStockThreshold ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-line p-6">
          <h2 className="text-h3">Recent stock movements</h2>
          <p className="text-body-sm text-muted">
            The latest adjustments, orders and returns affecting stock.
          </p>
        </div>
        {loading ? (
          <p className="p-6 text-body text-muted">Loading…</p>
        ) : movements.length === 0 ? (
          <EmptyState
            className="m-6"
            title="No stock movements yet"
            description="Adjustments and orders will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Quantity</th>
                  <th className="px-4 py-3 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement._id} className="border-t border-line">
                    <td className="px-4 py-3 text-muted">{shortDate(movement.createdAt)}</td>
                    <td className="px-4 py-3">{productLabel(movement.productId)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={movement.type === "stock-out" ? "danger" : "outline"}>
                        {movement.type ?? "—"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">{movement.quantity ?? 0}</td>
                    <td className="px-4 py-3 text-muted">
                      {movement.reason || movement.reference || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Adjust stock"
        description="Record an inbound, outbound or corrective stock movement."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="stock-adjustment-form" disabled={saving}>
              {saving ? "Saving…" : "Save adjustment"}
            </Button>
          </>
        }
      >
        <form
          id="stock-adjustment-form"
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => void submitAdjustment(event)}
        >
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="adjust-product" className="block text-label-md text-ink">
              Product
            </label>
            <Select
              id="adjust-product"
              value={productId}
              onChange={(event) => setProductId(event.target.value)}
              required
            >
              <option value="">Select a product…</option>
              {products.map((product) => (
                <option key={product._id} value={product._id}>
                  {product.name ?? product._id}
                  {product.sku ? ` — ${product.sku}` : ""}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="adjust-sku" className="block text-label-md text-ink">
              Variant SKU
            </label>
            <Input
              id="adjust-sku"
              value={variantSku}
              onChange={(event) => setVariantSku(event.target.value)}
              placeholder="Optional, for variant stock"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="adjust-type" className="block text-label-md text-ink">
              Movement type
            </label>
            <Select id="adjust-type" value={type} onChange={(event) => setType(event.target.value)}>
              {movementTypes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="adjust-quantity" className="block text-label-md text-ink">
              Quantity
            </label>
            <Input
              id="adjust-quantity"
              type="number"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder="e.g. 10"
              required
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="adjust-reason" className="block text-label-md text-ink">
              Reason
            </label>
            <Input
              id="adjust-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Physical stock count"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
