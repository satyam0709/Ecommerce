"use client";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  ExternalLink,
  HelpCircle,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingBag,
  User as UserIcon,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { resolveImage } from "@/components/product/ProductCard";
import { IconButton } from "@/components/ui/IconButton";
import { apiGet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import { useRealtimeSync, useSocketEvent } from "@/lib/realtime";

function roleDisplay(role) {
  if (role === "superadmin") return "Super Admin";
  if (role === "admin") return "Administrator";
  if (role === "manager") return "Manager";
  if (role === "staff") return "Staff Member";
  if (role === "viewer") return "Read-only Demo";
  return role ?? "Admin";
}

function initials(name) {
  return (
    String(name ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "LL"
  );
}

export function AdminTopbar({ onOpenMenu, sidebarCollapsed = false }) {
  const router = useRouter();
  const { user, logout } = useAuth();

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState({ orders: [], products: [], customers: [] });
  const [searchOpen, setSearchOpen] = useState(false);

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [liveFeed, setLiveFeed] = useState([]);
  const [summaryAlerts, setSummaryAlerts] = useState({
    pendingOrders: 0,
    pendingReturns: 0,
    lowStockCount: 0,
  });

  const searchRef = useRef(null);
  const alertsRef = useRef(null);
  const profileRef = useRef(null);
  const inputRef = useRef(null);

  const canViewDashboard =
    user?.role === "superadmin" || user?.permissions?.includes("dashboard:view") === true;
  const canViewSettings =
    user?.role === "superadmin" || user?.permissions?.includes("settings:view") === true;

  const loadAlerts = useCallback(() => {
    if (!canViewDashboard) return;
    void apiGet("/dashboard")
      .then((data) => {
        setSummaryAlerts({
          pendingOrders: Number(data?.pendingOrders ?? 0),
          pendingReturns: Number(data?.pendingReturns ?? 0),
          lowStockCount: Number(data?.lowStockCount ?? 0),
        });
      })
      .catch(() => {
        // Ignore transient alert fetch failures
      });
  }, [canViewDashboard]);

  useEffect(() => {
    queueMicrotask(loadAlerts);
  }, [loadAlerts]);
  useRealtimeSync(loadAlerts, { enabled: canViewDashboard, intervalMs: 25000 });

  const pushLiveEvent = useCallback((item) => {
    setLiveFeed((prev) =>
      [{ id: `${Date.now()}-${Math.random()}`, ts: new Date(), ...item }, ...prev].slice(0, 8),
    );
  }, []);

  useSocketEvent("order:placed", (payload) => {
    pushLiveEvent({
      title: `New order ${payload?.orderNumber ? `#${payload.orderNumber}` : "placed"}`,
      href: "/admin/orders",
      tone: "emerald",
    });
    loadAlerts();
  });
  useSocketEvent("return:created", () => {
    pushLiveEvent({
      title: "New customer return request submitted",
      href: "/admin/returns",
      tone: "amber",
    });
    loadAlerts();
  });
  useSocketEvent("inventory:low-stock", (payload) => {
    pushLiveEvent({
      title: `Low stock alert: ${payload?.name ?? "Product"}`,
      href: "/admin/inventory",
      tone: "rose",
    });
    loadAlerts();
  });

  useEffect(() => {
    const onPointerDown = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) setSearchOpen(false);
      if (alertsRef.current && !alertsRef.current.contains(event.target)) setAlertsOpen(false);
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false);
    };
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setAlertsOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || !canViewDashboard) {
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      void apiGet(`/dashboard/search?q=${encodeURIComponent(trimmed)}`)
        .then((data) => {
          if (active) {
            setResults({
              orders: data?.orders ?? [],
              products: data?.products ?? [],
              customers: data?.customers ?? [],
            });
          }
        })
        .catch(() => {
          if (active) setResults({ orders: [], products: [], customers: [] });
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, canViewDashboard]);

  const totalAlertCount =
    summaryAlerts.pendingOrders +
    summaryAlerts.pendingReturns +
    summaryAlerts.lowStockCount +
    liveFeed.length;

  const hasQuery = query.trim().length > 0;
  const totalSearchHits =
    results.orders.length + results.products.length + results.customers.length;

  const goTo = (href) => {
    setSearchOpen(false);
    setAlertsOpen(false);
    setProfileOpen(false);
    router.push(href);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur lg:px-8">
      <div className="flex flex-1 items-center gap-3">
        <IconButton
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Toggle sidebar"}
          onClick={onOpenMenu}
        >
          <Menu aria-hidden="true" className="size-5" />
        </IconButton>

        {canViewDashboard ? (
          <div ref={searchRef} className="relative w-full max-w-md">
            <div className="relative flex items-center">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 size-4 text-subtle"
              />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search orders, products, customers…"
                aria-label="Search orders, products, customers"
                className="h-11 w-full rounded-full border border-line-strong/70 bg-surface pr-16 pl-10 text-body-sm text-ink shadow-sm placeholder:text-subtle transition-[border-color,box-shadow] focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    setResults({ orders: [], products: [], customers: [] });
                  }}
                  className="absolute right-3 inline-flex size-5 items-center justify-center rounded-full text-subtle hover:text-ink"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-3 hidden rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-subtle sm:inline-block">
                  Ctrl K
                </kbd>
              )}
            </div>

            {searchOpen && hasQuery ? (
              <div className="absolute top-full left-0 z-50 mt-2 max-h-[26rem] w-full overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-xl">
                {searching ? (
                  <p className="px-3 py-4 text-center text-body-sm text-muted">Searching…</p>
                ) : totalSearchHits === 0 ? (
                  <p className="px-3 py-4 text-center text-body-sm text-muted">
                    No matching orders, products, or customers for &ldquo;{query.trim()}&rdquo;.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {results.orders.length > 0 ? (
                      <div>
                        <p className="px-3 py-1 text-[11px] font-semibold tracking-[0.12em] text-subtle uppercase">
                          Orders
                        </p>
                        {results.orders.map((order) => (
                          <button
                            key={order.id}
                            type="button"
                            onClick={() =>
                              goTo(`/admin/orders?orderId=${encodeURIComponent(order.id)}`)
                            }
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-page"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-label-sm font-medium text-ink">
                                #{order.orderNumber} · {order.customerName}
                              </p>
                              <p className="text-[12px] text-muted">{order.status}</p>
                            </div>
                            <span className="shrink-0 text-label-sm font-semibold text-ink tabular-nums">
                              {money(order.total)}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : null}

                    {results.products.length > 0 ? (
                      <div>
                        <p className="px-3 py-1 text-[11px] font-semibold tracking-[0.12em] text-subtle uppercase">
                          Products
                        </p>
                        {results.products.map((prod) => {
                          const img = resolveImage(prod.image);
                          return (
                            <button
                              key={prod.id}
                              type="button"
                              onClick={() => goTo("/admin/products")}
                              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-page"
                            >
                              <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-page">
                                {img ? (
                                  <Image
                                    src={img}
                                    alt={prod.name}
                                    fill
                                    sizes="36px"
                                    unoptimized
                                    className="object-cover"
                                  />
                                ) : (
                                  <Package aria-hidden="true" className="size-4 text-subtle" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-label-sm font-medium text-ink">
                                  {prod.name}
                                </p>
                                <p className="text-[12px] text-muted">SKU: {prod.sku}</p>
                              </div>
                              <span className="shrink-0 text-label-sm font-semibold text-ink tabular-nums">
                                {money(prod.price)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    {results.customers.length > 0 ? (
                      <div>
                        <p className="px-3 py-1 text-[11px] font-semibold tracking-[0.12em] text-subtle uppercase">
                          Customers
                        </p>
                        {results.customers.map((cust) => (
                          <button
                            key={cust.id}
                            type="button"
                            onClick={() =>
                              goTo(`/admin/customers?search=${encodeURIComponent(cust.email)}`)
                            }
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-page"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-label-sm font-medium text-ink">
                                {cust.name}
                              </p>
                              <p className="truncate text-[12px] text-muted">{cust.email}</p>
                            </div>
                            <span className="shrink-0 text-[12px] font-medium text-subtle tabular-nums">
                              {money(cust.totalSpent)}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-label-md text-muted">Workspace</p>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div ref={alertsRef} className="relative">
          <button
            type="button"
            aria-label="Notifications and operational alerts"
            onClick={() => setAlertsOpen((v) => !v)}
            className="relative inline-flex size-10 items-center justify-center rounded-full border border-line bg-page text-ink transition-colors hover:border-accent hover:text-accent"
          >
            <Bell aria-hidden="true" className="size-4" />
            {totalAlertCount > 0 ? (
              <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-rose-500 ring-2 ring-surface" />
            ) : null}
          </button>

          {alertsOpen ? (
            <div className="fixed inset-x-4 top-20 z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-3 shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-80">
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <p className="text-label-md font-semibold text-ink">Store Alerts</p>
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                  Live
                </span>
              </div>

              <div className="mt-2.5 space-y-1.5">
                <button
                  type="button"
                  onClick={() => goTo("/admin/orders?status=Order%20Placed")}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-body-sm transition-colors hover:bg-page"
                >
                  <span className="flex items-center gap-2.5 text-ink">
                    <ShoppingBag aria-hidden="true" className="size-4 text-amber-600" />
                    Pending orders
                  </span>
                  <span className="font-semibold text-ink tabular-nums">
                    {summaryAlerts.pendingOrders}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => goTo("/admin/inventory")}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-body-sm transition-colors hover:bg-page"
                >
                  <span className="flex items-center gap-2.5 text-ink">
                    <AlertTriangle aria-hidden="true" className="size-4 text-rose-600" />
                    Low stock products
                  </span>
                  <span className="font-semibold text-ink tabular-nums">
                    {summaryAlerts.lowStockCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => goTo("/admin/returns")}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-body-sm transition-colors hover:bg-page"
                >
                  <span className="flex items-center gap-2.5 text-ink">
                    <Package aria-hidden="true" className="size-4 text-indigo-600" />
                    Return requests
                  </span>
                  <span className="font-semibold text-ink tabular-nums">
                    {summaryAlerts.pendingReturns}
                  </span>
                </button>
              </div>

              {liveFeed.length > 0 ? (
                <div className="mt-3 border-t border-line pt-2.5">
                  <p className="px-2 text-[11px] font-semibold tracking-[0.12em] text-subtle uppercase">
                    Recent Realtime Activity
                  </p>
                  <div className="mt-1.5 space-y-1">
                    {liveFeed.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => goTo(ev.href)}
                        className="block w-full rounded-lg px-2.5 py-1.5 text-left text-[12px] text-ink hover:bg-page"
                      >
                        {ev.title}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <Link
          href="/"
          title="Open storefront"
          className="hidden size-10 items-center justify-center rounded-full border border-line bg-page text-subtle transition-colors hover:border-accent hover:text-accent sm:inline-flex"
        >
          <HelpCircle aria-hidden="true" className="size-4" />
        </Link>

        {user ? (
          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-2.5 rounded-full border border-line bg-page py-1 pr-3 pl-1.5 transition-colors hover:border-accent"
            >
              <span className="relative flex size-8 items-center justify-center rounded-full bg-inverse text-label-sm font-semibold text-on-inverse">
                {initials(user.name)}
                <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-surface" />
              </span>
              <span className="hidden text-left sm:block">
                <span className="block max-w-32 truncate text-label-sm font-semibold text-ink leading-tight">
                  {user.name}
                </span>
                <span className="block text-[11px] text-subtle leading-tight">
                  {roleDisplay(user.role)}
                </span>
              </span>
              <ChevronDown aria-hidden="true" className="size-3.5 text-subtle" />
            </button>

            {profileOpen ? (
              <div className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-line bg-surface p-2 shadow-xl">
                <div className="border-b border-line px-3 py-2">
                  <p className="truncate text-label-sm font-semibold text-ink">{user.name}</p>
                  <p className="truncate text-[12px] text-muted">{user.email}</p>
                </div>
                <div className="mt-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => goTo("/admin/profile")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-body-sm text-ink transition-colors hover:bg-page"
                  >
                    <UserIcon aria-hidden="true" className="size-4 text-subtle" />
                    Profile &amp; 2FA Security
                  </button>
                  {canViewSettings ? (
                    <button
                      type="button"
                      onClick={() => goTo("/admin/settings")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-body-sm text-ink transition-colors hover:bg-page"
                    >
                      <Settings aria-hidden="true" className="size-4 text-subtle" />
                      Store Settings
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => goTo("/")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-body-sm text-ink transition-colors hover:bg-page"
                  >
                    <ExternalLink aria-hidden="true" className="size-4 text-subtle" />
                    View Live Store
                  </button>
                </div>
                <div className="mt-1 border-t border-line pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void logout().then(() => window.location.replace("/"));
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-body-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                  >
                    <LogOut aria-hidden="true" className="size-4" />
                    Sign out
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <Link href="/admin/login" className="text-label-sm text-accent hover:underline">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
