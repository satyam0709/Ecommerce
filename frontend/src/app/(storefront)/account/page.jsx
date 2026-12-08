"use client";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { resolveImage } from "@/components/product/ProductCard";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { apiDelete, apiGet, apiList, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, shortDate } from "@/lib/format";
import { useRealtimeSync } from "@/lib/realtime";
import { useShop } from "@/lib/shop";
import { cn } from "@/lib/utils/cn";

const ACCOUNT_LINKS = [
  {
    href: "/account/orders",
    label: "My Orders",
    description: "Track shipments, invoices, and past purchases",
    icon: Package,
    tone: "bg-indigo-50 text-indigo-600",
  },
  {
    href: "/account/addresses",
    label: "Saved Addresses",
    description: "Manage delivery locations for faster checkout",
    icon: MapPin,
    tone: "bg-emerald-50 text-emerald-600",
  },
  {
    href: "/account/returns",
    label: "Returns & Refunds",
    description: "Request or follow up on return pickups",
    icon: RotateCcw,
    tone: "bg-amber-50 text-amber-700",
  },
  {
    href: "/wishlist",
    label: "Saved Wishlist",
    description: "Curated pieces you saved for later",
    icon: Heart,
    tone: "bg-rose-50 text-rose-600",
  },
];

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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

function orderStatusBadge(status) {
  const s = String(status ?? "").toLowerCase();
  if (s === "delivered") {
    return { cls: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" };
  }
  if (s === "cancelled" || s === "rejected") {
    return { cls: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-500" };
  }
  if (s === "shipped" || s === "out for delivery") {
    return { cls: "bg-indigo-50 text-indigo-700 border-indigo-200", dot: "bg-indigo-500" };
  }
  return { cls: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" };
}

function SpendingMiniChart({ orders }) {
  const series = useMemo(() => {
    const now = new Date();
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return {
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: SHORT_MONTHS[d.getMonth()],
        spent: 0,
        count: 0,
      };
    });
    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const order of orders) {
      if (["Cancelled", "Refunded"].includes(order.status)) continue;
      const dt = new Date(order.createdAt);
      if (Number.isNaN(dt.getTime())) continue;
      const hit = map.get(`${dt.getFullYear()}-${dt.getMonth()}`);
      if (hit) {
        hit.spent += Number(order.total ?? 0);
        hit.count += 1;
      }
    }
    return buckets;
  }, [orders]);

  const maxSpent = Math.max(1000, ...series.map((b) => b.spent));

  return (
    <div className="grid grid-cols-6 items-end gap-3 pt-4">
      {series.map((bucket) => {
        const heightPct = Math.round((bucket.spent / maxSpent) * 100);
        return (
          <div key={bucket.key} className="flex flex-col items-center gap-2">
            <span className="text-[11px] font-medium text-muted tabular-nums">
              {bucket.spent > 0 ? `₹${Math.round(bucket.spent / 100) / 10}k` : "₹0"}
            </span>
            <div className="flex h-28 w-full items-end justify-center rounded-xl bg-page p-1.5">
              <div
                style={{ height: `${bucket.spent > 0 ? Math.max(14, heightPct) : 6}%` }}
                className={cn(
                  "w-full rounded-lg transition-all",
                  bucket.spent > 0
                    ? "bg-gradient-to-t from-accent to-[#8da07b]"
                    : "bg-border",
                )}
              />
            </div>
            <span className="text-[11px] font-semibold text-subtle">{bucket.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { user, ready, refresh, logout, logoutAll } = useAuth();
  const { wishlist, cart } = useShop();
  const { toast } = useToast();

  const [orderCount, setOrderCount] = useState(0);
  const [recentOrders, setRecentOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [saving, setSaving] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState("");

  const [totpEnabled, setTotpEnabled] = useState(false);
  const [totpLoading, setTotpLoading] = useState(false);
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpPassword, setTotpPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [totpSetup, setTotpSetup] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState([]);

  const isAdminAccount = ["staff", "manager", "admin", "superadmin"].includes(user?.role);

  useEffect(() => {
    if (ready && !user) router.replace("/login?next=/account");
  }, [ready, user, router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setName(user.name);
      setMobile(user.mobile ?? "");
    });
    return () => {
      active = false;
    };
  }, [user]);

  const loadOrders = useCallback(() => {
    if (!ready || !user) return;
    setOrdersLoading(true);
    void apiList("/orders?limit=25")
      .then((result) => {
        setOrderCount(result.total ?? result.items?.length ?? 0);
        setRecentOrders(result.items ?? []);
      })
      .catch(() => {
        setOrderCount(0);
        setRecentOrders([]);
      })
      .finally(() => {
        setOrdersLoading(false);
      });
  }, [ready, user]);

  useEffect(() => {
    queueMicrotask(loadOrders);
  }, [loadOrders]);

  useRealtimeSync(loadOrders, { enabled: Boolean(ready && user), intervalMs: 25000 });

  useEffect(() => {
    if (!ready || !user) return;
    let active = true;
    setSessionsLoading(true);
    void apiList("/auth/sessions")
      .then(({ items }) => {
        if (active) setSessions(items);
      })
      .catch((cause) => {
        if (active) {
          toast({
            title: "Could not load active sessions",
            description: errorMessage(cause),
            variant: "error",
          });
        }
      })
      .finally(() => {
        if (active) setSessionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready, user, toast]);

  useEffect(() => {
    if (!ready || !isAdminAccount) return;
    let active = true;
    setTotpLoading(true);
    void apiGet("/auth/totp")
      .then((result) => {
        if (active) setTotpEnabled(result.enabled);
      })
      .catch((cause) => {
        if (active) {
          toast({
            title: "Could not load two-factor status",
            description: errorMessage(cause),
            variant: "error",
          });
        }
      })
      .finally(() => {
        if (active) setTotpLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready, isAdminAccount, toast]);

  const metrics = useMemo(() => {
    const activeShipments = recentOrders.filter((o) =>
      ["Order Placed", "Order Confirmed", "Processing", "Packed", "Shipped", "Out for Delivery"].includes(
        o.status,
      ),
    ).length;
    const delivered = recentOrders.filter((o) => o.status === "Delivered").length;
    const totalSpent = recentOrders
      .filter((o) => !["Cancelled", "Refunded"].includes(o.status))
      .reduce((sum, o) => sum + Number(o.total ?? 0), 0);
    return { activeShipments, delivered, totalSpent };
  }, [recentOrders]);

  if (!ready) {
    return <div className="py-20 text-center text-body text-muted">Loading your account…</div>;
  }
  if (!user) return null;

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await apiPatch("/auth/me", { name, mobile: mobile || undefined });
      await refresh();
      toast({ title: "Profile updated", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not update profile",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const handleLogoutAll = async () => {
    setSigningOutAll(true);
    try {
      await logoutAll();
      router.replace("/");
    } catch (cause) {
      toast({
        title: "Could not sign out all devices",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setSigningOutAll(false);
    }
  };

  const handleRevokeSession = async (session) => {
    setRevokingSessionId(session.id);
    try {
      await apiDelete(`/auth/sessions/${session.id}`);
      setSessions((current) => current.filter((item) => item.id !== session.id));
      if (session.current) {
        await logout();
        router.replace("/");
        return;
      }
      toast({ title: "Device signed out", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not sign out this device",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setRevokingSessionId("");
    }
  };

  const handleStartTotpSetup = async () => {
    setTotpBusy(true);
    try {
      const setup = await apiPost("/auth/totp/setup", { password: totpPassword });
      setTotpSetup(setup);
      setTotpPassword("");
      setTotpCode("");
    } catch (cause) {
      toast({
        title: "Could not start two-factor setup",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleEnableTotp = async () => {
    setTotpBusy(true);
    try {
      const result = await apiPost("/auth/totp/enable", { code: totpCode });
      setTotpEnabled(true);
      setTotpSetup(null);
      setRecoveryCodes(result.recoveryCodes);
      setTotpCode("");
      toast({
        title: "Two-factor authentication enabled",
        description: "Save your recovery codes now. They will only be shown once.",
        variant: "success",
      });
    } catch (cause) {
      toast({
        title: "Could not enable two-factor authentication",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async () => {
    setTotpBusy(true);
    try {
      await apiPost("/auth/totp/disable", { password: totpPassword, code: totpCode });
      setTotpEnabled(false);
      setRecoveryCodes([]);
      setTotpPassword("");
      setTotpCode("");
      toast({ title: "Two-factor authentication disabled", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not disable two-factor authentication",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleCopyRecoveryCodes = async () => {
    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard access is unavailable in this browser");
      }
      await navigator.clipboard.writeText(recoveryCodes.join("\n"));
      setRecoveryCodes([]);
      toast({ title: "Recovery codes copied", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not copy recovery codes",
        description: errorMessage(cause),
        variant: "error",
      });
    }
  };

  const statCards = [
    {
      label: "Total Orders",
      value: orderCount,
      hint: `${metrics.delivered} delivered`,
      icon: ShoppingBag,
      tone: "bg-indigo-50 text-indigo-600",
      href: "/account/orders",
    },
    {
      label: "Active Shipments",
      value: metrics.activeShipments,
      hint: "In progress now",
      icon: Truck,
      tone: "bg-amber-50 text-amber-700",
      href: "/account/orders",
    },
    {
      label: "Saved Wishlist",
      value: wishlist.length,
      hint: `${cart?.items?.length ?? 0} in bag`,
      icon: Heart,
      tone: "bg-rose-50 text-rose-600",
      href: "/wishlist",
    },
    {
      label: "Total Wardrobe Spend",
      value: money(metrics.totalSpent),
      hint: `${user.addresses?.length ?? 0} saved addresses`,
      icon: Coins,
      tone: "bg-emerald-50 text-emerald-600",
      href: "/account/addresses",
    },
  ];

  return (
    <div className="space-y-6">
        {/* Personal Dashboard Hero Header */}
        <div className="rounded-3xl border border-line/90 bg-gradient-to-br from-surface via-surface to-page/75 p-6 shadow-[0_2px_10px_-4px_rgb(36_36_32/0.06),0_20px_42px_-28px_rgb(36_36_32/0.22)] lg:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <span className="relative flex size-16 shrink-0 items-center justify-center rounded-2xl bg-inverse text-h3 font-semibold text-on-inverse shadow-sm">
                {initials(user.name)}
                <span className="absolute -right-1 -bottom-1 size-4 rounded-full bg-emerald-500 ring-2 ring-surface" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">
                    <Sparkles aria-hidden="true" className="size-3.5" />
                    Member Dashboard
                  </span>
                  {user.isVerified ? (
                    <Badge variant="success">Verified</Badge>
                  ) : (
                    <Badge variant="outline">Unverified</Badge>
                  )}
                </div>
                <h1 className="mt-1 text-h2 font-semibold tracking-tight text-ink">
                  Welcome back, {user.name}
                </h1>
                <p className="text-body-sm text-muted">{user.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isAdminAccount ? (
                <ButtonLink href="/admin" size="sm">
                  <LayoutDashboard aria-hidden="true" className="size-4" />
                  Open Admin Dashboard
                </ButtonLink>
              ) : (
                <ButtonLink href="/shop" size="sm">
                  <ShoppingBag aria-hidden="true" className="size-4" />
                  Explore New Arrivals
                </ButtonLink>
              )}
              <Button variant="secondary" size="sm" onClick={() => void handleLogout()}>
                <LogOut aria-hidden="true" className="size-4" />
                Sign out
              </Button>
            </div>
          </div>
        </div>

        {/* 4 Clickable Summary KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <Link key={stat.label} href={stat.href} className="group block h-full">
                <div className="flex h-full items-start gap-3.5 rounded-2xl border border-line/90 bg-surface p-4 shadow-[0_2px_10px_-4px_rgb(36_36_32/0.06),0_16px_34px_-26px_rgb(36_36_32/0.2)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:border-accent/40 group-hover:shadow-[0_14px_30px_-14px_rgb(36_36_32/0.16)]">
                  <span
                    className={cn(
                      "inline-flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-black/5 transition-transform duration-300 group-hover:scale-105",
                      stat.tone,
                    )}
                  >
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-muted">{stat.label}</p>
                    <p className="mt-1 truncate text-h3 font-bold text-ink tabular-nums">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-[12px] text-subtle">{stat.hint}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Main Content Grid: Recent Orders + Spending Activity | Profile Editor */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {/* Recent Orders Card */}
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-3.5">
                <div>
                  <h2 className="text-label-lg font-semibold text-ink">Recent Orders</h2>
                  <p className="text-[12px] text-muted">
                    Live status updates on your latest purchases
                  </p>
                </div>
                <Link
                  href="/account/orders"
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-accent hover:underline"
                >
                  View All <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              </div>

              {ordersLoading ? (
                <p className="py-10 text-center text-body-sm text-muted">Loading your orders…</p>
              ) : recentOrders.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-body-sm text-muted">
                    You haven&apos;t placed any orders yet.
                  </p>
                  <Link
                    href="/shop"
                    className="mt-2 inline-block text-label-sm font-semibold text-accent hover:underline"
                  >
                    Browse the collection →
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {recentOrders.slice(0, 4).map((order) => {
                    const oid = String(order._id ?? order.id ?? "");
                    const badge = orderStatusBadge(order.status);
                    const items = order.items ?? [];
                    const firstThumb = resolveImage(items[0]?.image);
                    return (
                      <li key={oid} className="py-3.5 last:pb-0">
                        <Link
                          href={`/account/orders/${encodeURIComponent(oid)}`}
                          className="group flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-page">
                              {firstThumb ? (
                                <Image
                                  src={firstThumb}
                                  alt={items[0]?.name ?? "Order item"}
                                  fill
                                  sizes="48px"
                                  unoptimized
                                  className="object-cover"
                                />
                              ) : (
                                <Package aria-hidden="true" className="size-5 text-subtle" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-label-md font-semibold text-ink group-hover:text-accent">
                                #{order.orderNumber ?? oid.slice(-6).toUpperCase()}
                              </p>
                              <p className="text-[12px] text-muted">
                                {shortDate(order.createdAt)} · {items.length}{" "}
                                {items.length === 1 ? "piece" : "pieces"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                                badge.cls,
                              )}
                            >
                              <span className={cn("size-1.5 rounded-full", badge.dot)} />
                              {order.status}
                            </span>
                            <span className="text-label-md font-bold text-ink tabular-nums">
                              {money(order.total)}
                            </span>
                            <ArrowRight
                              aria-hidden="true"
                              className="size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                            />
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* 6-Month Wardrobe Spending Chart */}
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-label-lg font-semibold text-ink">6-Month Wardrobe Spend</h2>
                  <p className="text-[12px] text-muted">
                    Monthly overview of your completed &amp; active orders
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent">
                  <CheckCircle2 aria-hidden="true" className="size-4" />
                  Synced live
                </span>
              </div>
              <SpendingMiniChart orders={recentOrders} />
            </div>

            {/* Quick Navigation Cards */}
            <div className="grid gap-4 sm:grid-cols-2">
              {ACCOUNT_LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <Link key={link.href} href={link.href} className="group block h-full">
                    <div className="flex h-full items-start gap-4 rounded-2xl border border-line/90 bg-surface p-4 shadow-[0_2px_10px_-4px_rgb(36_36_32/0.06),0_16px_34px_-26px_rgb(36_36_32/0.2)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:border-accent/40 group-hover:shadow-[0_14px_30px_-14px_rgb(36_36_32/0.16)]">
                      <span
                        className={cn(
                          "inline-flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-black/5 transition-transform duration-300 group-hover:scale-105",
                          link.tone,
                        )}
                      >
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="flex items-center justify-between text-label-md font-semibold text-ink group-hover:text-accent">
                          {link.label}
                          <ArrowRight aria-hidden="true" className="size-4 text-subtle" />
                        </span>
                        <span className="mt-1 block text-body-sm text-muted">
                          {link.description}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Right Column: Profile + Security Quick Actions */}
          <div className="space-y-6">
            <Card padding="md" className="rounded-2xl">
              <h2 className="text-h3 font-semibold">Profile Details</h2>
              <p className="mt-1 text-body-sm text-muted">
                Keep your contact details current for order updates.
              </p>
              <form
                className="mt-5 space-y-4"
                onSubmit={(event) => void handleSaveProfile(event)}
              >
                <FormField id="profile-name" label="Full name" required>
                  {(field) => (
                    <Input
                      {...field}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                    />
                  )}
                </FormField>
                <FormField id="profile-email" label="Email">
                  {(field) => <Input {...field} value={user.email} disabled />}
                </FormField>
                <FormField id="profile-mobile" label="Mobile">
                  {(field) => (
                    <Input
                      {...field}
                      value={mobile}
                      placeholder="+91 98765 43210"
                      onChange={(event) => setMobile(event.target.value)}
                    />
                  )}
                </FormField>
                <Button type="submit" className="w-full" disabled={saving}>
                  <Save aria-hidden="true" className="size-4" />
                  {saving ? "Saving…" : "Save changes"}
                </Button>
              </form>
              {!user.isVerified ? (
                <p className="mt-4 text-body-sm text-muted">
                  Verify your email to complete your account.{" "}
                  <Link
                    href={`/verify?email=${encodeURIComponent(user.email)}`}
                    className="text-accent underline underline-offset-4"
                  >
                    Verify now
                  </Link>
                </p>
              ) : null}
            </Card>

            <Card padding="md" className="rounded-2xl">
              <div className="flex items-center gap-2">
                <ShieldCheck aria-hidden="true" className="size-5 text-accent" />
                <h2 className="text-label-lg font-semibold text-ink">Session Security</h2>
              </div>
              <p className="mt-1 text-body-sm text-muted">
                {sessions.length} active {sessions.length === 1 ? "session" : "sessions"} signed in.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4 w-full"
                disabled={signingOutAll}
                onClick={() => void handleLogoutAll()}
              >
                <LogOut aria-hidden="true" className="size-4" />
                {signingOutAll ? "Signing out…" : "Sign out all devices"}
              </Button>
            </Card>
          </div>
        </div>

        {/* Active Devices List */}
        <Card padding="md" className="rounded-2xl">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-h3 font-semibold">Active Devices</h2>
              <p className="mt-1 text-body-sm text-muted">
                Review devices signed in to your account and end sessions you no longer recognize.
              </p>
            </div>
            {sessionsLoading ? <span className="text-body-sm text-muted">Loading…</span> : null}
          </div>
          <ul className="mt-4 divide-y divide-line">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="break-all text-label-md text-ink">
                    {session.userAgent || "Browser session"}
                    {session.current ? (
                      <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                        Current device
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-body-sm text-muted">
                    IP {session.ip || "Unavailable"} · Last active{" "}
                    {`${new Date(session.lastUsedAt).toISOString().replace("T", " ").slice(0, 19)} UTC`}
                  </p>
                </div>
                <Button
                  variant="tertiary"
                  size="sm"
                  disabled={revokingSessionId === session.id}
                  onClick={() => void handleRevokeSession(session)}
                >
                  <LogOut aria-hidden="true" className="size-4" />
                  {revokingSessionId === session.id ? "Signing out…" : "Sign out"}
                </Button>
              </li>
            ))}
            {!sessionsLoading && sessions.length === 0 ? (
              <li className="py-4 text-body-sm text-muted">No active devices found.</li>
            ) : null}
          </ul>
        </Card>

        {/* Admin / Staff Two-Factor Authentication Card */}
        {isAdminAccount ? (
          <Card padding="md" className="rounded-2xl">
            <h2 className="text-h3 font-semibold">Admin Two-Factor Authentication</h2>
            <p className="mt-2 text-body-sm text-muted">
              Protect admin sign-in with a time-based authenticator code. Save recovery codes
              somewhere secure; each code works once.
            </p>
            {totpLoading ? (
              <p className="mt-4 text-body-sm text-muted">Checking two-factor status…</p>
            ) : totpSetup ? (
              <div className="mt-5 space-y-4">
                <p className="text-body-sm text-muted">
                  Add this key to your authenticator app, then enter its current six-digit code.
                  Setup expires at {new Date(totpSetup.expiresAt).toLocaleTimeString()}.
                </p>
                <code className="block break-all rounded-md bg-page p-3 text-body-sm text-ink">
                  {totpSetup.secret}
                </code>
                <FormField id="totp-enable-code" label="Authenticator code">
                  {(field) => (
                    <Input
                      {...field}
                      value={totpCode}
                      onChange={(event) => setTotpCode(event.target.value)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                    />
                  )}
                </FormField>
                <div className="flex flex-wrap gap-3">
                  <Button
                    disabled={totpBusy || totpCode.length !== 6}
                    onClick={() => void handleEnableTotp()}
                  >
                    {totpBusy ? "Enabling…" : "Confirm and enable"}
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={totpBusy}
                    onClick={() => {
                      void apiDelete("/auth/totp/setup")
                        .then(() => setTotpSetup(null))
                        .catch((cause) =>
                          toast({
                            title: "Could not cancel setup",
                            description: errorMessage(cause),
                            variant: "error",
                          }),
                        );
                    }}
                  >
                    Cancel setup
                  </Button>
                </div>
              </div>
            ) : totpEnabled ? (
              <div className="mt-5 space-y-4">
                <Badge variant="success">Enabled</Badge>
                {recoveryCodes.length ? (
                  <div className="rounded-md border border-warning/40 bg-warning/5 p-4">
                    <p className="text-label-md text-ink">
                      Save these recovery codes now. They will not be shown again.
                    </p>
                    <pre className="mt-3 grid grid-cols-2 gap-2 whitespace-pre-wrap font-mono text-body-sm text-ink">
                      {recoveryCodes.join("\n")}
                    </pre>
                    <Button
                      className="mt-3"
                      variant="secondary"
                      onClick={() => void handleCopyRecoveryCodes()}
                    >
                      Copy and hide recovery codes
                    </Button>
                  </div>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id="totp-disable-password" label="Current password">
                    {(field) => (
                      <Input
                        {...field}
                        type="password"
                        autoComplete="current-password"
                        value={totpPassword}
                        onChange={(event) => setTotpPassword(event.target.value)}
                      />
                    )}
                  </FormField>
                  <FormField id="totp-disable-code" label="Authenticator or recovery code">
                    {(field) => (
                      <Input
                        {...field}
                        value={totpCode}
                        onChange={(event) => setTotpCode(event.target.value)}
                        autoComplete="one-time-code"
                        autoCapitalize="characters"
                      />
                    )}
                  </FormField>
                </div>
                <Button
                  variant="secondary"
                  disabled={totpBusy || !totpPassword || !totpCode}
                  onClick={() => void handleDisableTotp()}
                >
                  {totpBusy ? "Disabling…" : "Disable two-factor authentication"}
                </Button>
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-end gap-3">
                <FormField id="totp-setup-password" label="Confirm current password">
                  {(field) => (
                    <Input
                      {...field}
                      type="password"
                      autoComplete="current-password"
                      value={totpPassword}
                      onChange={(event) => setTotpPassword(event.target.value)}
                    />
                  )}
                </FormField>
                <Button
                  disabled={totpBusy || !totpPassword}
                  onClick={() => void handleStartTotpSetup()}
                >
                  {totpBusy ? "Starting…" : "Set up authenticator"}
                </Button>
              </div>
            )}
          </Card>
        ) : null}
    </div>
  );
}
