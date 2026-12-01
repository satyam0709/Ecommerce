"use client";
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Boxes,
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
  ShoppingCart,
  Star,
  Tags,
  TicketPercent,
  Truck,
  Undo2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNavigation } from "@/constants/adminNavigation";
import { useAuth } from "@/lib/auth";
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
};
export function AdminSidebar({ onNavigate, className }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const groups = adminNavigation
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          (user?.role === "superadmin" || !item.superadminOnly) &&
          (user?.role === "superadmin" || user?.permissions?.includes(item.permission) === true),
      ),
    }))
    .filter((group) => group.items.length > 0);
  return (
    <aside className={cn("flex flex-col bg-inverse text-on-inverse", className)}>
      <div className="flex h-16 shrink-0 items-center border-b border-on-inverse/10 px-5">
        <Link
          href="/admin"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="flex size-8 items-center justify-center rounded-md bg-on-inverse text-label-sm text-inverse">
            LL
          </span>
          <span className="text-label-md tracking-[0.02em]">Admin</span>
        </Link>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-5">
        {groups.map((group) => (
          <div key={group.title} className="mb-6 last:mb-0">
            <p className="px-3 pb-2 text-label-sm uppercase tracking-[0.14em] text-on-inverse/40">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = iconMap[item.icon];
                const isActive =
                  item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
                if (!item.available) {
                  return (
                    <li key={item.href}>
                      <span
                        aria-disabled="true"
                        className="flex items-center gap-3 rounded-md px-3 py-2 text-body text-on-inverse/35"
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
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-3 py-2 text-body transition-colors",
                        isActive
                          ? "bg-accent text-on-accent"
                          : "text-on-inverse/75 hover:bg-on-inverse/10 hover:text-on-inverse",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-on-inverse/10 px-5 py-4">
        <p className="text-body-sm text-on-inverse/40">Phase 0 foundation</p>
      </div>
    </aside>
  );
}
