"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminTopbar } from "@/components/layout/AdminTopbar";
import { Drawer } from "@/components/ui/Drawer";
import { adminNavigation } from "@/constants/adminNavigation";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils/cn";

export function AdminShell({ children }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const { user, ready, loggingOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isPublicAdminPage = ["/admin/login", "/admin/installation"].includes(pathname);

  const isAdmin = Boolean(
    user && ["admin", "staff", "manager", "superadmin", "viewer"].includes(user.role),
  );
  const allItems = adminNavigation.flatMap((group) => group.items);
  const canViewItem = (item) =>
    Boolean(
      user &&
      item.available &&
      (user.role === "superadmin" ||
        (user.permissions?.includes(item.permission) === true &&
          (!item.superadminOnly || user.role === "viewer"))),
    );
  const firstPermittedHref = user ? (allItems.find(canViewItem)?.href ?? null) : null;
  const route = allItems
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((left, right) => right.href.length - left.href.length)[0];
  const hasPermission = Boolean(
    user &&
    (user.role === "superadmin" || pathname === "/admin/profile" || (route && canViewItem(route))),
  );
  const shouldRedirectToFirstPermitted = Boolean(
    !isPublicAdminPage &&
    ready &&
    isAdmin &&
    pathname === "/admin" &&
    !hasPermission &&
    firstPermittedHref &&
    firstPermittedHref !== "/admin",
  );

  useEffect(() => {
    if (!isPublicAdminPage && ready && !user && !loggingOut) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (shouldRedirectToFirstPermitted) {
      router.replace(firstPermittedHref);
    }
  }, [
    firstPermittedHref,
    isPublicAdminPage,
    loggingOut,
    pathname,
    ready,
    router,
    shouldRedirectToFirstPermitted,
    user,
  ]);

  if (isPublicAdminPage) {
    return children;
  }
  if (!ready || !user || shouldRedirectToFirstPermitted) {
    return <p className="p-8 text-body text-muted">Checking admin access…</p>;
  }

  if (!isAdmin || (!route && pathname !== "/admin/profile") || !hasPermission) {
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-h2 font-medium">Admin access denied</h1>
        <p className="mt-3 text-body text-muted">
          Your account does not have permission to view this section.
        </p>
        <Link href="/admin" className="mt-6 inline-block text-accent underline">
          Back to dashboard
        </Link>
      </main>
    );
  }

  const handleMenuToggle = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      setDesktopSidebarCollapsed((prev) => !prev);
    } else {
      setMobileNavOpen(true);
    }
  };

  return (
    <div
      className={cn(
        "min-h-dvh bg-page",
        desktopSidebarCollapsed
          ? "md:grid md:grid-cols-[minmax(0,1fr)]"
          : "md:grid md:grid-cols-[16.5rem_minmax(0,1fr)]",
      )}
    >
      {!desktopSidebarCollapsed ? (
        <div className="sticky top-0 hidden h-dvh md:block">
          <AdminSidebar className="h-full w-full" />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col">
        <AdminTopbar onOpenMenu={handleMenuToggle} sidebarCollapsed={desktopSidebarCollapsed} />
        {user.role === "viewer" ? (
          <div
            role="status"
            className="border-b border-accent/20 bg-accent-soft px-4 py-2 text-center text-body-sm text-ink lg:px-8"
          >
            Read-only demo account — you can explore the admin panel, but changes are blocked.
          </div>
        ) : null}
        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>

      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        title="Admin menu"
        side="left"
        bodyClassName="p-0"
      >
        <AdminSidebar onNavigate={() => setMobileNavOpen(false)} className="min-h-full" />
      </Drawer>
    </div>
  );
}
