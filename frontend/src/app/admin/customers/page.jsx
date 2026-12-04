"use client";
import { Eye } from "lucide-react";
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
import { apiGet, apiList, apiPatch, errorMessage } from "@/lib/api";
import { money, shortDate } from "@/lib/format";
export default function AdminCustomersPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) {
        params.set("search", search);
      }
      if (status) {
        params.set("status", status);
      }
      const result = await apiList(`/users/customers?${params.toString()}`);
      setRows(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      toast({
        title: "Could not load customers",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [page, search, status, toast]);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const nextSearch = sp.get("search");
    if (nextSearch) setSearch(nextSearch);
  }, []);
  useEffect(() => {
    void load();
  }, [load, refreshKey]);
  const openCustomer = async (id) => {
    setSelectedId(id);
    setDetail(null);
    setDetailLoading(true);
    try {
      setDetail(await apiGet(`/users/customers/${id}`));
    } catch (error) {
      toast({
        title: "Could not load customer",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setDetailLoading(false);
    }
  };
  const toggleBlock = async () => {
    if (!detail) {
      return;
    }
    const isBlocked = detail.status === "blocked";
    setBusy(true);
    try {
      const updated = await apiPatch(`/users/customers/${detail._id}`, {
        status: isBlocked ? "active" : "blocked",
        isActive: isBlocked,
      });
      setDetail(updated);
      setRefreshKey((key) => key + 1);
      toast({ title: isBlocked ? "Customer unblocked" : "Customer blocked", variant: "success" });
    } catch (error) {
      toast({
        title: "Could not update customer",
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
        eyebrow="Customers"
        title="Customers"
        description="Browse customer accounts, view their order history and manage access."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
            Refresh
          </Button>
        }
      />

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by name, email or mobile…"
            className="min-w-64 flex-1"
          />
          <Select
            aria-label="Customer status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </Select>
          <p className="text-body-sm text-muted">
            {total} customer{total === 1 ? "" : "s"}
          </p>
        </div>

        {loading ? (
          <p className="p-6 text-body text-muted">Loading customers…</p>
        ) : rows.length === 0 ? (
          <EmptyState
            className="m-6"
            title="No customers found"
            description="Try a different search or status filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Mobile</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-4 py-3 font-medium">Spent</th>
                  <th className="px-4 py-3 font-medium">Verified</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((customer) => (
                  <tr key={customer._id} className="border-t border-line hover:bg-accent-soft/40">
                    <td className="px-4 py-3">
                      <span className="block font-medium text-ink">
                        {customer.name ?? "Unnamed"}
                      </span>
                      <span className="block text-body-sm text-muted">{customer.email ?? "—"}</span>
                    </td>
                    <td className="px-4 py-3 text-muted">{customer.mobile ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{shortDate(customer.createdAt)}</td>
                    <td className="px-4 py-3">{money(customer.totalSpent)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={customer.isVerified ? "success" : "outline"}>
                        {customer.isVerified ? "Verified" : "Pending"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={customer.status === "blocked" ? "danger" : "success"}>
                        {customer.status ?? "active"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void openCustomer(customer._id)}
                        aria-label={`View ${customer.name ?? "customer"}`}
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
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        title={detail ? (detail.name ?? "Customer details") : "Customer details"}
        description={detail?.email}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelectedId(null)}>
              Close
            </Button>
            <Button
              variant={detail?.status === "blocked" ? "secondary" : "danger"}
              disabled={busy || detailLoading || !detail}
              onClick={() => void toggleBlock()}
            >
              {detail?.status === "blocked" ? "Unblock customer" : "Block customer"}
            </Button>
          </>
        }
      >
        {detailLoading || !detail ? (
          <p className="text-body text-muted">Loading customer details…</p>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-md border border-line bg-accent-soft/40 p-4 sm:grid-cols-3">
              <div>
                <p className="text-label-sm uppercase tracking-wide text-muted">Mobile</p>
                <p className="text-body text-ink">{detail.mobile ?? "—"}</p>
              </div>
              <div>
                <p className="text-label-sm uppercase tracking-wide text-muted">Joined</p>
                <p className="text-body text-ink">{shortDate(detail.createdAt)}</p>
              </div>
              <div>
                <p className="text-label-sm uppercase tracking-wide text-muted">Lifetime spent</p>
                <p className="text-body text-ink">{money(detail.totalSpent)}</p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-label-md text-ink">
                Order history ({detail.orderCount ?? (detail.orders ?? []).length})
              </h3>
              {(detail.orders ?? []).length === 0 ? (
                <p className="text-body-sm text-muted">
                  This customer has not placed any orders yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-line">
                  <table className="w-full min-w-[480px] border-collapse text-left text-body-sm">
                    <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                      <tr>
                        <th className="px-3 py-2 font-medium">Order</th>
                        <th className="px-3 py-2 font-medium">Date</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(detail.orders ?? []).map((order, index) => (
                        <tr key={order._id ?? index} className="border-t border-line">
                          <td className="px-3 py-2">{order.orderNumber ?? order._id ?? "—"}</td>
                          <td className="px-3 py-2 text-muted">{shortDate(order.createdAt)}</td>
                          <td className="px-3 py-2">{order.status ?? "—"}</td>
                          <td className="px-3 py-2 text-right">{money(order.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
