"use client";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock,
  Coins,
  Eye,
  MoreHorizontal,
  Package,
  PieChart as PieIcon,
  Shirt,
  ShoppingCart,
  TrendingUp,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartCard } from "@/components/admin/ChartCard";
import { StatCard } from "@/components/admin/StatCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { resolveImage } from "@/components/product/ProductCard";
import { apiGet, errorMessage } from "@/lib/api";
import { useAdminFilter } from "@/lib/admin-filter";
import { useAuth } from "@/lib/auth";
import { useRealtimeSync } from "@/lib/realtime";
import { cn } from "@/lib/utils/cn";

function useCurrency(symbol = "₹") {
  return useCallback(
    (v) => `${symbol}${Number(v ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`,
    [symbol],
  );
}

function compact(symbol, v) {
  const n = Number(v ?? 0);
  if (n >= 1e7) return `${symbol}${(n / 1e7).toFixed(1)}Cr`;
  if (n >= 1e5) return `${symbol}${(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `${symbol}${(n / 1e3).toFixed(0)}k`;
  return `${symbol}${n}`;
}

function Thumb({ src, alt, size = 40 }) {
  const img = resolveImage(src);
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
      style={{ width: size, height: size }}
    >
      {img ? (
        <Image src={img} alt={alt ?? ""} fill sizes={`${size}px`} unoptimized className="object-cover" />
      ) : (
        <Package aria-hidden="true" className="size-4 text-slate-400" />
      )}
    </span>
  );
}

const RANK = [
  "bg-amber-100 text-amber-700",
  "bg-slate-100 text-slate-600",
  "bg-orange-100 text-orange-700",
  "bg-indigo-50 text-indigo-600",
  "bg-indigo-50 text-indigo-600",
];

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { queryString } = useAdminFilter();
  const [range, setRange] = useState("monthly");
  const [state, setState] = useState({ loading: true, error: "", data: null });

  const can = (p) => user?.role === "superadmin" || user?.permissions?.includes(p);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: !s.data, error: "" }));
    const q = queryString ? `&${queryString}` : "";
    const base = "/admin/dashboard";
    try {
      const [summary, chart, top, recent, low, breakdown, categories] = await Promise.all([
        apiGet(`${base}/summary?${queryString}`),
        apiGet(`${base}/sales-chart?range=${range}${q}`),
        apiGet(`${base}/top-products?limit=5${q}`),
        apiGet(`${base}/recent-orders?limit=5${q}`),
        apiGet(`${base}/low-stock?limit=5`),
        apiGet(`${base}/order-status-breakdown?${queryString}`),
        apiGet(`${base}/category-sales?${queryString}`),
      ]);
      setState({
        loading: false,
        error: "",
        data: { summary, chart, top, recent, low, breakdown, categories },
      });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: errorMessage(e) }));
    }
  }, [queryString, range]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);
  useRealtimeSync(load, { intervalMs: 30000 });

  const d = state.data;
  const s = d?.summary ?? {};
  const sym = s.currencySymbol || "₹";
  const money = useCurrency(sym);
  const loading = state.loading;
  const firstName = String(user?.name ?? "Admin").split(/\s+/)[0];

  const kpis = [
    { label: "Total Sales", value: money(s.totalSales), pct: s.changes?.salesPct, icon: ShoppingCart, tone: "bg-indigo-50 text-[#4F46E5]", href: "/admin/reports?tab=sales" },
    { label: "Total Orders", value: Number(s.totalOrders ?? 0).toLocaleString("en-IN"), pct: s.changes?.ordersPct, icon: Boxes, tone: "bg-violet-50 text-violet-600", href: "/admin/orders" },
    { label: "Total Customers", value: Number(s.totalCustomers ?? 0).toLocaleString("en-IN"), pct: s.changes?.customersPct, icon: Users, tone: "bg-emerald-50 text-emerald-600", href: "/admin/customers" },
    { label: "Total Products", value: Number(s.totalProducts ?? 0).toLocaleString("en-IN"), pct: s.changes?.productsPct, icon: Shirt, tone: "bg-sky-50 text-sky-600", href: "/admin/products" },
    { label: "Total Revenue", value: money(s.totalRevenue), pct: s.changes?.revenuePct, icon: Coins, tone: "bg-teal-50 text-teal-600", href: "/admin/payments" },
  ];
  const statuses = [
    { label: "Pending Orders", value: s.pendingOrders ?? 0, icon: Clock, tone: "bg-orange-50 text-orange-500", href: "/admin/orders?status=Order%20Placed" },
    { label: "Completed Orders", value: s.completedOrders ?? 0, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-600", href: "/admin/orders?status=Delivered" },
    { label: "Cancelled Orders", value: s.cancelledOrders ?? 0, icon: XCircle, tone: "bg-rose-50 text-rose-500", href: "/admin/orders?status=Cancelled" },
    { label: "Low Stock Products", value: s.lowStockCount ?? 0, icon: Package, tone: "bg-violet-50 text-violet-600", href: "/admin/inventory" },
  ];

  const statusData = (d?.breakdown?.statusBreakdown ?? []).filter((x) => x.value > 0);
  const paymentData = d?.breakdown?.paymentMethods ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Welcome back, <span className="font-semibold text-slate-800">{firstName}</span>! Here&apos;s
          what&apos;s happening with your store today.
        </p>
      </div>

      {state.error && !d ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {state.error}{" "}
          <button type="button" onClick={() => void load()} className="font-semibold underline">
            Retry
          </button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => (
          <StatCard key={k.label} label={k.label} value={k.value} changePct={k.pct} changeLabel="vs last period" icon={k.icon} iconTone={k.tone} href={k.href} loading={loading} />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statuses.map((k) => (
          <StatCard key={k.label} variant="status" label={k.label} value={Number(k.value).toLocaleString("en-IN")} icon={k.icon} iconTone={k.tone} href={k.href} loading={loading} />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          icon={TrendingUp}
          title="Sales Overview"
          subtitle="Total sales and orders over time"
          loading={loading}
          action={
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5">
              {["monthly", "yearly"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-semibold capitalize",
                    range === r ? "bg-[#4F46E5] text-white" : "text-slate-500 hover:text-slate-800",
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          }
        >
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={d?.chart?.series ?? []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#4F46E5" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gOrders" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="l" tickFormatter={(v) => compact(sym, v)} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} width={60} />
                <YAxis yAxisId="r" orientation="right" hide />
                <Tooltip
                  formatter={(v, n) => (n === "Sales" ? money(v) : v)}
                  labelFormatter={(_, p) => p?.[0]?.payload?.fullLabel ?? ""}
                  contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }}
                />
                <Legend verticalAlign="top" height={28} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Area yAxisId="l" type="monotone" dataKey="sales" name="Sales" stroke="#4F46E5" strokeWidth={2.5} fill="url(#gSales)" dot={{ r: 3 }} />
                <Area yAxisId="r" type="monotone" dataKey="orders" name="Orders" stroke="#10B981" strokeWidth={2} fill="url(#gOrders)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          icon={Trophy}
          iconClassName="text-amber-500"
          title="Top-Selling Products"
          loading={loading}
          empty={!d?.top?.length}
          action={can("products:view") ? <Link href="/admin/products" className="text-xs font-semibold text-[#4F46E5] hover:underline">View All →</Link> : null}
        >
          <ul className="divide-y divide-slate-100">
            {(d?.top ?? []).slice(0, 5).map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <span className={cn("inline-flex size-7 items-center justify-center rounded-full text-[11px] font-bold", RANK[i])}>#{p.rank}</span>
                <Thumb src={p.thumbnail} alt={p.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{p.name}</p>
                  <p className="truncate text-xs text-slate-500">{p.category}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">{p.unitsSold} sold</p>
                  <p className="text-sm font-bold text-slate-900">{money(p.price)}</p>
                </div>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          icon={ShoppingCart}
          title="Recent Orders"
          subtitle="Latest orders from your store"
          loading={loading}
          empty={!d?.recent?.length}
          emptyMessage="No orders in the selected range."
          bodyClassName="-mx-5"
          action={can("orders:view") ? <Link href="/admin/orders" className="text-xs font-semibold text-[#4F46E5] hover:underline">View All Orders →</Link> : null}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  {["Order ID", "Customer", "Products", "Amount", "Status", "Ordered At", "Action"].map((h) => (
                    <th key={h} className="px-5 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(d?.recent ?? []).map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-semibold text-[#4F46E5]">
                      <Link href={`/admin/orders?orderId=${o.id}`}>#{o.orderNumber}</Link>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex size-7 items-center justify-center rounded-full bg-indigo-50 text-[11px] font-bold text-[#4F46E5]">
                          {o.customer.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="max-w-32 truncate font-medium text-slate-800">{o.customer.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {o.items.slice(0, 3).map((it, idx) => (
                            <Thumb key={idx} src={it.image} alt={it.name} size={28} />
                          ))}
                        </div>
                        <span className="text-xs text-slate-500">{o.itemCount} {o.itemCount === 1 ? "item" : "items"}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-bold text-slate-900">{money(o.amount)}</td>
                    <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-5 py-3 text-xs whitespace-nowrap text-slate-500">
                      {new Date(o.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-1">
                        <Link href={`/admin/orders?orderId=${o.id}`} aria-label="View order" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><Eye className="size-4" /></Link>
                        <Link href={`/admin/orders?orderId=${o.id}`} aria-label="More actions" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><MoreHorizontal className="size-4" /></Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard
          icon={AlertTriangle}
          iconClassName="text-rose-500"
          title="Low Stock Alerts"
          subtitle="Products that need to be restocked soon"
          loading={loading}
          empty={!d?.low?.length}
          emptyMessage="All products are well stocked."
          action={can("inventory:view") ? <Link href="/admin/inventory" className="text-xs font-semibold text-[#4F46E5] hover:underline">View All →</Link> : null}
        >
          <ul className="divide-y divide-slate-100">
            {(d?.low ?? []).map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <Thumb src={p.thumbnail} alt={p.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{p.name}</p>
                  <p className="truncate text-xs text-slate-500">SKU: {p.sku}</p>
                </div>
                <span className="rounded-md bg-rose-50 px-2 py-1 text-xs font-bold text-rose-600">{p.stockLeft} left</span>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-4">
        <ChartCard icon={PieIcon} title="Orders by Status" loading={loading} empty={!statusData.length}>
          <div className="h-56">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {statusData.map((e) => <Cell key={e.name} fill={e.color} />)}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard icon={Boxes} title="Category-wise Sales" loading={loading} empty={!d?.categories?.length}>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={d?.categories ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => compact(sym, v)} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={48} />
                <Tooltip formatter={(v) => money(v)} />
                <Bar dataKey="sales" name="Sales" radius={[6, 6, 0, 0]}>
                  {(d?.categories ?? []).map((c, i) => (
                    <Cell key={c.id} fill={["#4F46E5", "#10B981", "#F59E0B", "#EC4899", "#0EA5E9"][i % 5]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard icon={Coins} title="Payment Methods" loading={loading} empty={!paymentData.length}>
          <div className="h-56">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={paymentData} dataKey="value" nameKey="name" outerRadius={80}>
                  {paymentData.map((e) => <Cell key={e.name} fill={e.color} />)}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard icon={TrendingUp} title="Daily Sales (30 days)" loading={loading}>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={d?.chart?.dailySeries ?? []}>
                <XAxis dataKey="name" hide />
                <YAxis hide />
                <Tooltip formatter={(v, n) => (n === "Sales" ? money(v) : v)} />
                <Bar dataKey="sales" name="Sales" fill="#4F46E5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="flex justify-end">
        <Link href="/admin/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#4F46E5]">
          Go to order management <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}
