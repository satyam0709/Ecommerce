"use client";
import { usePathname } from "next/navigation";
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

  let redirectTarget = null;
  if (!isPublicAdminPage && ready) {
    if (!user) {
      redirectTarget = "/";
    } else if (!isAdmin) {
      redirectTarget = "/account";
    } else if (
      pathname === "/admin" ||
      (!route && pathname !== "/admin/profile") ||
      !hasPermission
    ) {
      if (firstPermittedHref && pathname !== firstPermittedHref) {
        redirectTarget = firstPermittedHref;
      } else if (
        pathname !== "/admin/dashboard" &&
        (user.role === "superadmin" || user.permissions?.includes("dashboard:view") === true)
      ) {
        redirectTarget = "/admin/dashboard";
      } else {
        redirectTarget = "/";
      }
    }
  }

  useEffect(() => {
    if (!isPublicAdminPage && redirectTarget && !loggingOut) {
      window.location.replace(redirectTarget);
    }
  }, [isPublicAdminPage, loggingOut, redirectTarget]);

  if (isPublicAdminPage) {
    return children;
  }
  if (!ready || !user || !isAdmin || Boolean(redirectTarget)) {
    return <div className="min-h-dvh bg-page" />;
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
        "min-h-dvh bg-page md:grid md:h-dvh md:grid-rows-[minmax(0,1fr)] md:overflow-hidden",
        desktopSidebarCollapsed
          ? "md:grid-cols-[minmax(0,1fr)]"
          : "md:grid-cols-[16.5rem_minmax(0,1fr)]",
      )}
    >
      {!desktopSidebarCollapsed ? (
        <div className="hidden min-h-0 md:block md:h-full">
          <AdminSidebar className="h-full w-full" />
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-col md:h-full">
        <AdminTopbar onOpenMenu={handleMenuToggle} sidebarCollapsed={desktopSidebarCollapsed} />
        {user.role === "viewer" ? (
          <div
            role="status"
            className="shrink-0 border-b border-accent/20 bg-accent-soft px-4 py-2 text-center text-body-sm text-ink lg:px-8"
          >
            Read-only demo account — you can explore the admin panel, but changes are blocked.
          </div>
        ) : null}
        <main
          data-lenis-prevent
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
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
