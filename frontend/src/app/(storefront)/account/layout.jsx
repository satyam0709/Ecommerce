"use client";
import {
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  RotateCcw,
  ShoppingBag,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Container } from "@/components/ui/Container";
import { useAuth } from "@/lib/auth";
import { useShop } from "@/lib/shop";
import { cn } from "@/lib/utils/cn";

export default function AccountLayout({ children }) {
  const pathname = usePathname();
  const { user, ready, loggingOut, isAdmin, logout } = useAuth();
  const { wishlist } = useShop();

  useEffect(() => {
    if (!ready) return;
    if (!user && !loggingOut) {
      window.location.replace("/");
      return;
    }
    if (isAdmin) {
      window.location.replace("/admin/dashboard");
    }
  }, [ready, user, loggingOut, isAdmin]);

  if (!ready || !user || isAdmin) {
    return null;
  }

  const navItems = [
    { href: "/account", label: "Dashboard Overview", icon: User, exact: true },
    { href: "/account/orders", label: "My Orders", icon: Package },
    { href: "/account/addresses", label: "Saved Addresses", icon: MapPin },
    { href: "/account/returns", label: "Returns & Refunds", icon: RotateCcw },
    {
      href: "/wishlist",
      label: "Saved Wishlist",
      icon: Heart,
      badge: wishlist?.length > 0 ? wishlist.length : null,
    },
    { href: "/shop", label: "Browse Collection", icon: ShoppingBag },
  ];

  return (
    <div className="bg-page py-6 lg:py-10">
      <Container>
        <div className="grid gap-6 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
          <aside className="h-fit rounded-2xl border border-line bg-surface p-3 shadow-xs lg:sticky lg:top-24">
            {user ? (
              <div className="mb-3 border-b border-line px-3 pt-1 pb-3">
                <p className="truncate text-label-md font-semibold text-ink">{user.name}</p>
                <p className="truncate text-[12px] text-muted">{user.email}</p>
              </div>
            ) : null}

            <nav aria-label="Account navigation" className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-body-sm font-medium transition-colors",
                      active
                        ? "bg-accent text-on-accent shadow-xs"
                        : "text-ink/80 hover:bg-page hover:text-ink",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge ? (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                          active ? "bg-on-accent/20 text-on-accent" : "bg-accent-soft text-accent",
                        )}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}

              {isAdmin ? (
                <Link
                  href="/admin/dashboard"
                  className="mt-2 flex items-center gap-3 rounded-xl border border-line bg-page px-3 py-2.5 text-body-sm font-semibold text-accent transition-colors hover:border-accent"
                >
                  <LayoutDashboard aria-hidden="true" className="size-4 shrink-0" />
                  <span>Admin Panel</span>
                </Link>
              ) : null}
            </nav>

            {user ? (
              <div className="mt-3 border-t border-line pt-2">
                <button
                  type="button"
                  onClick={() => {
                    void logout().then(() => window.location.replace("/"));
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-body-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                >
                  <LogOut aria-hidden="true" className="size-4 shrink-0" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : null}
          </aside>

          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </div>
  );
}
