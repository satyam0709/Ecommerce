"use client";
import { ArrowUpRight, Boxes, CircleAlert, PackageCheck, ShoppingBag, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { apiGet, errorMessage } from "@/lib/api";
import { money, shortDate } from "@/lib/format";
const tableHead = "px-4 py-3 font-medium";
const tableCell = "px-4 py-3 align-top";
function customerName(order) {
  const customer = order.customer;
  if (typeof customer === "string") {
    return customer;
  }
  return customer?.name ?? customer?.email ?? "—";
}
function orderId(order) {
  return String(order._id ?? order.id ?? "");
}
export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) {
        params.set("from", from);
      }
      if (to) {
        params.set("to", to);
      }
      const query = params.toString();
      setData(await apiGet(`/dashboard${query ? `?${query}` : ""}`));
    } catch (error) {
      toast({
        title: "Could not load dashboard",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [from, to, toast]);
  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);
  const [period, setPeriod] = useState("monthly");
  const graph = useMemo(
    () => (period === "yearly" ? (data?.yearlyGraph ?? []) : (data?.salesGraph ?? [])),
    [data, period],
  );
  const maxRevenue = useMemo(
    () => Math.max(1, ...graph.map((point) => Number(point.revenue ?? 0))),
    [graph],
  );
  const lowStock = data?.lowStockProducts ?? [];
  const recentOrders = data?.recentOrders ?? [];
  const topProducts = data?.topSellingProducts ?? [];
  const stats = [
    {
      label: "Revenue",
      value: money(data?.totalRevenue ?? data?.totalSales ?? 0),
      hint: "In selected range",
      icon: ArrowUpRight,
    },
    {
      label: "Orders",
      value: String(data?.totalOrders ?? 0),
      hint: `${data?.allTimeOrders ?? 0} all time`,
      icon: ShoppingBag,
    },
    {
      label: "Customers",
      value: String(data?.totalCustomers ?? 0),
      hint: "Registered",
      icon: Users,
    },
    { label: "Products", value: String(data?.totalProducts ?? 0), hint: "In catalog", icon: Boxes },
  ];
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="A live snapshot of store performance, orders, and catalog health."
        actions={
          <ButtonLink href="/admin/reports" variant="secondary" size="sm">
            View reports <ArrowUpRight aria-hidden="true" className="size-4" />
          </ButtonLink>
        }
      />

      <Card className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label htmlFor="dashboard-from" className="block text-label-md text-ink">
            From
          </label>
          <Input
            id="dashboard-from"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="w-44"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="dashboard-to" className="block text-label-md text-ink">
            To
          </label>
          <Input
            id="dashboard-to"
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="w-44"
          />
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setFrom("");
            setTo("");
          }}
          disabled={!from && !to}
        >
          Clear dates
        </Button>
        <p className="ml-auto text-body-sm text-subtle">
          {loading ? "Refreshing…" : from || to ? "Filtered view" : "All time"}
        </p>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-label-sm uppercase tracking-[0.1em] text-muted">{stat.label}</p>
                <Icon aria-hidden="true" className="size-4 text-accent" />
              </div>
              <p className="text-h2">{stat.value}</p>
              <p className="text-body-sm text-subtle">{stat.hint}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="space-y-4 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-h3">Revenue over time</h2>
              <p className="text-body-sm text-muted">Monthly revenue from orders</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full border border-line p-0.5">
                {["monthly", "yearly"].map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setPeriod(option)}
                    className={`rounded-full px-3 py-1 text-body-sm capitalize ${period === option ? "bg-accent text-white" : "text-muted"}`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <Badge variant="outline">
                {graph.length} {period === "yearly" ? "year" : "month"}
                {graph.length === 1 ? "" : "s"}
              </Badge>
            </div>
          </div>
          {graph.length === 0 ? (
            <p className="rounded-md border border-dashed border-line-strong px-4 py-12 text-center text-body text-muted">
              No sales data for the selected range yet.
            </p>
          ) : (
            <div className="flex h-56 items-end gap-2 overflow-x-auto pb-1">
              {graph.map((point, index) => {
                const revenue = Number(point.revenue ?? 0);
                const height = Math.max(4, Math.round((revenue / maxRevenue) * 100));
                return (
                  <div
                    key={`${point.label ?? "period"}-${index}`}
                    className="flex h-full min-w-12 flex-1 flex-col items-center justify-end gap-2"
                  >
                    <div className="flex h-full w-full items-end">
                      <div
                        className="w-full rounded-t-sm bg-accent transition-all duration-300 hover:bg-accent-hover"
                        style={{ height: `${height}%` }}
                        title={`${point.label ?? "—"}: ${money(revenue)} · ${point.orders ?? 0} orders`}
                      />
                    </div>
                    <span className="text-[10px] whitespace-nowrap text-subtle">
                      {point.label ?? "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <div>
            <h2 className="text-h3">Order health</h2>
            <p className="text-body-sm text-muted">Statuses in the selected range</p>
          </div>
          <div className="space-y-3">
            {[
              { label: "Pending", value: data?.pendingOrders ?? 0, variant: "warning" },
              {
                label: "Completed",
                value: data?.completedOrders ?? 0,
                variant: "success",
              },
              { label: "Cancelled", value: data?.cancelledOrders ?? 0, variant: "danger" },
              { label: "Refunded", value: data?.refundedOrders ?? 0, variant: "outline" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between border-b border-line pb-3 last:border-0 last:pb-0"
              >
                <span className="text-body text-muted">{item.label}</span>
                <Badge variant={item.variant}>{item.value}</Badge>
              </div>
            ))}
          </div>
          <ButtonLink href="/admin/orders" variant="tertiary" size="sm" className="w-full">
            Open orders <ArrowUpRight aria-hidden="true" className="size-4" />
          </ButtonLink>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card padding="none" className="overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-4 py-4">
            <div>
              <h2 className="text-h3">Recent orders</h2>
              <p className="text-body-sm text-muted">Latest activity in the selected range</p>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-body-sm text-accent hover:underline"
            >
              View all <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className={tableHead}>Order</th>
                  <th className={tableHead}>Customer</th>
                  <th className={tableHead}>Date</th>
                  <th className={tableHead}>Status</th>
                  <th className={`${tableHead} text-right`}>Total</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted">
                      No orders found.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((order, index) => (
                    <tr
                      key={orderId(order) || order.orderNumber || index}
                      className="border-t border-line hover:bg-accent-soft/40"
                    >
                      <td className={tableCell}>
                        <Link
                          href={`/admin/orders?search=${encodeURIComponent(order.orderNumber ?? orderId(order))}`}
                          className="font-medium text-accent hover:underline"
                        >
                          {order.orderNumber ?? orderId(order).slice(0, 8) ?? "Order"}
                        </Link>
                      </td>
                      <td className={tableCell}>{customerName(order)}</td>
                      <td className={`${tableCell} text-muted`}>{shortDate(order.createdAt)}</td>
                      <td className={tableCell}>
                        <Badge variant="outline">{order.status ?? "—"}</Badge>
                      </td>
                      <td className={`${tableCell} text-right`}>{money(order.total ?? 0)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-4">
          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-line px-4 py-4">
              <h2 className="text-h3">Top selling products</h2>
              <p className="text-body-sm text-muted">By units sold</p>
            </div>
            <div className="divide-y divide-line">
              {topProducts.length === 0 ? (
                <p className="px-4 py-8 text-center text-body text-muted">No product sales yet.</p>
              ) : (
                topProducts.map((product, index) => (
                  <div
                    key={String(product._id ?? index)}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-label-sm text-accent">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body text-ink">
                        {product.name ?? "Unnamed product"}
                      </p>
                      <p className="text-body-sm text-subtle">{product.quantity ?? 0} sold</p>
                    </div>
                    <span className="text-body-sm font-medium">{money(product.revenue ?? 0)}</span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card padding="none" className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-4 py-4">
              <CircleAlert aria-hidden="true" className="size-4 text-highlight" />
              <h2 className="text-h3">Low stock</h2>
              <Badge variant={lowStock.length ? "sale" : "success"}>{lowStock.length}</Badge>
            </div>
            <div className="divide-y divide-line">
              {lowStock.length === 0 ? (
                <p className="px-4 py-8 text-center text-body text-muted">
                  All products are above threshold.
                </p>
              ) : (
                lowStock.map((item, index) => (
                  <div
                    key={item.id ?? index}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-body text-ink">
                        {item.name ?? "Unnamed product"}
                      </p>
                      <p className="text-body-sm text-subtle">Threshold {item.threshold ?? 0}</p>
                    </div>
                    <Badge variant="danger">{item.stock ?? 0} left</Badge>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-line px-4 py-3">
              <ButtonLink href="/admin/inventory" variant="tertiary" size="sm" className="w-full">
                Manage inventory <PackageCheck aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
