"use client";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  ChevronDown,
  CreditCard,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutTemplate,
  Mail,
  MessageSquare,
  Package,
  Percent,
  Ruler,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Tags,
  TicketPercent,
  Truck,
  Undo2,
  UserCog,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { adminNavigation } from "@/constants/adminNavigation";
import { apiGet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRealtimeSync } from "@/lib/realtime";
import { cn } from "@/lib/utils/cn";

const iconMap = {
  dashboard: LayoutDashboard,
  products: Package,
  categories: Tags,
  brands: BadgeCheck,
  inventory: Boxes,
  "size-charts": Ruler,
  orders: ShoppingCart,
  returns: Undo2,
  coupons: TicketPercent,
  customers: Users,
  reviews: Star,
  banners: ImageIcon,
  homepage: LayoutTemplate,
  pages: FileText,
  contact: MessageSquare,
  messages: Mail,
  "email-templates": Mail,
  newsletter: Send,
  reports: BarChart3,
  taxes: Percent,
  seo: Search,
  payments: CreditCard,
  shipping: Truck,
  settings: Settings,
  roles: ShieldCheck,
  activity: Activity,
  profile: UserCog,
};

/**
 * Contextual sub-links matching the reference dashboard's expandable chevrons
 * while preserving every top-level section in adminNavigation.js.
 */
const SUB_LINKS = {
  "/admin/orders": [
    { label: "All Orders", href: "/admin/orders" },
    { label: "Pending Orders", href: "/admin/orders?status=Order%20Placed" },
    { label: "Completed Orders", href: "/admin/orders?status=Delivered" },
    { label: "Cancelled Orders", href: "/admin/orders?status=Cancelled" },
  ],
  "/admin/products": [
    { label: "All Products", href: "/admin/products" },
    { label: "Size Charts", href: "/admin/size-charts", permission: "sizeCharts:view" },
  ],
  "/admin/inventory": [
    { label: "Stock & Movements", href: "/admin/inventory" },
    { label: "Low Stock Report", href: "/admin/reports?tab=low-stock", permission: "reports:view" },
  ],
  "/admin/reports": [
    { label: "Sales Overview", href: "/admin/reports?tab=sales" },
    { label: "Product Sales", href: "/admin/reports?tab=products" },
    { label: "Category & Brand", href: "/admin/reports?tab=categories" },
    { label: "Top Customers", href: "/admin/reports?tab=customers" },
    { label: "Order Breakdown", href: "/admin/reports?tab=orders" },
    { label: "Payment Summary", href: "/admin/reports?tab=payments" },
    { label: "Tax / GST Report", href: "/admin/reports?tab=tax" },
  ],
  "/admin/roles": [
    { label: "Roles & Staff", href: "/admin/roles" },
    { label: "Activity Audit Log", href: "/admin/activity", permission: "activity:view" },
    { label: "My Profile & 2FA", href: "/admin/profile" },
  ],
};

export function AdminSidebar({ onNavigate, className }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [counts, setCounts] = useState({ pendingOrders: 0, lowStockCount: 0, pendingReturns: 0 });
  const [expandedItems, setExpandedItems] = useState({ "/admin/orders": false });

  const canPerm = useCallback(
    (perm) => !perm || user?.role === "superadmin" || user?.permissions?.includes(perm) === true,
    [user],
  );

  const canViewDashboard = canPerm("dashboard:view");

  const loadCounts = useCallback(() => {
    if (!canViewDashboard) return;
    void apiGet("/dashboard")
      .then((res) => {
        setCounts({
          pendingOrders: Number(res?.pendingOrders ?? 0),
          lowStockCount: Number(res?.lowStockCount ?? 0),
          pendingReturns: Number(res?.pendingReturns ?? 0),
        });
      })
      .catch(() => {
        // Silent fallback
      });
  }, [canViewDashboard]);

  useEffect(() => {
    queueMicrotask(loadCounts);
  }, [loadCounts]);
  useRealtimeSync(loadCounts, { enabled: canViewDashboard, intervalMs: 25000 });

  const groups = adminNavigation
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          (user?.role === "superadmin" || !item.superadminOnly) &&
          (user?.role === "superadmin" ||
            item.href === "/admin/profile" ||
            user?.permissions?.includes(item.permission) === true),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const toggleSubmenu = (href) => {
    setExpandedItems((prev) => ({ ...prev, [href]: !prev[href] }));
  };

  const badgeForItem = (href) => {
    if (href === "/admin/orders" && counts.pendingOrders > 0) {
      return { value: counts.pendingOrders, tone: "bg-accent text-on-accent" };
    }
    if (href === "/admin/inventory" && counts.lowStockCount > 0) {
      return { value: counts.lowStockCount, tone: "bg-amber-500/25 text-amber-200" };
    }
    if (href === "/admin/returns" && counts.pendingReturns > 0) {
      return { value: counts.pendingReturns, tone: "bg-rose-500/25 text-rose-200" };
    }
    return null;
  };

  const roleSubtitle =
    user?.role === "staff"
      ? "Staff Workspace"
      : user?.role === "manager"
        ? "Store Manager"
        : "E-Commerce Admin";

  return (
    <aside className={cn("flex h-full flex-col bg-inverse text-on-inverse", className)}>
      <div className="flex h-16 shrink-0 items-center border-b border-on-inverse/10 px-5">
        <Link
          href="/admin"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-on-accent shadow-sm">
            <ShoppingBag aria-hidden="true" className="size-4" />
          </span>
          <span className="leading-tight">
            <span className="block text-label-md font-semibold tracking-[0.02em] text-on-inverse">
              Loom &amp; Line
            </span>
            <span className="block text-[11px] text-on-inverse/55">{roleSubtitle}</span>
          </span>
        </Link>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.title} className="mb-5 last:mb-0">
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.14em] text-on-inverse/45 uppercase">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = iconMap[item.icon] ?? Package;
                const isActive =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const badge = badgeForItem(item.href);
                const subLinks = (SUB_LINKS[item.href] ?? []).filter((sub) =>
                  canPerm(sub.permission),
                );
                const hasSubs = subLinks.length > 0;
                const isExpanded = Boolean(expandedItems[item.href] || (hasSubs && isActive));

                if (!item.available) {
                  return (
                    <li key={item.href}>
                      <span
                        aria-disabled="true"
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-body-sm text-on-inverse/35"
                      >
                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        <span className="text-[10px] tracking-[0.08em] uppercase">Soon</span>
                      </span>
                    </li>
                  );
                }

                return (
                  <li key={item.href}>
                    <div
                      className={cn(
                        "flex items-center rounded-lg transition-all",
                        isActive
                          ? "bg-accent text-on-accent shadow-sm"
                          : "text-on-inverse/78 hover:bg-on-inverse/10 hover:text-on-inverse",
                      )}
                    >
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={isActive ? "page" : undefined}
                        className="flex min-w-0 flex-1 items-center gap-3 py-2 pr-2 pl-3 text-body-sm font-medium"
                      >
                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                        <span className="flex-1 truncate">{item.label}</span>
                        {badge ? (
                          <span
                            className={cn(
                              "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                              isActive ? "bg-on-accent/20 text-on-accent" : badge.tone,
                            )}
                          >
                            {badge.value}
                          </span>
                        ) : null}
                      </Link>
                      {hasSubs ? (
                        <button
                          type="button"
                          aria-label={`Toggle ${item.label} submenu`}
                          onClick={() => toggleSubmenu(item.href)}
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg opacity-75 hover:opacity-100"
                        >
                          <ChevronDown
                            aria-hidden="true"
                            className={cn(
                              "size-3.5 transition-transform",
                              isExpanded ? "rotate-180" : "rotate-0",
                            )}
                          />
                        </button>
                      ) : null}
                    </div>

                    {hasSubs && isExpanded ? (
                      <ul className="mt-1 ml-6 space-y-0.5 border-l border-on-inverse/15 pl-3">
                        {subLinks.map((sub) => (
                          <li key={sub.href + sub.label}>
                            <Link
                              href={sub.href}
                              onClick={onNavigate}
                              className="block rounded-md px-2.5 py-1.5 text-[12px] text-on-inverse/65 transition-colors hover:bg-on-inverse/8 hover:text-on-inverse"
                            >
                              {sub.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-on-inverse/10 p-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="group block rounded-xl border border-on-inverse/12 bg-gradient-to-br from-on-inverse/10 via-on-inverse/5 to-transparent p-3.5 transition-colors hover:border-accent/60"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-label-sm font-semibold text-on-inverse">
              Loom &amp; Line Fashion
            </span>
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 text-on-inverse/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-on-inverse"
            />
          </div>
          <p className="mt-1 text-[12px] leading-snug text-on-inverse/60">
            Manage your online clothing store efficiently. Open live storefront.
          </p>
        </Link>
      </div>
    </aside>
  );
}
