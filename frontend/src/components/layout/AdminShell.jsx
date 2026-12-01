"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminTopbar } from "@/components/layout/AdminTopbar";
import { Drawer } from "@/components/ui/Drawer";
import { adminNavigation } from "@/constants/adminNavigation";
import { useAuth } from "@/lib/auth";
export function AdminShell({ children }) {
  const [navOpen, setNavOpen] = useState(false);
  const { user, ready } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isPublicAdminPage = ["/admin/login", "/admin/installation"].includes(pathname);

  useEffect(() => {
    if (!isPublicAdminPage && ready && !user) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isPublicAdminPage, pathname, ready, router, user]);

  if (isPublicAdminPage) {
    return children;
  }
  if (!ready || !user) {
    return <p className="p-8 text-body text-muted">Checking admin access…</p>;
  }

  const isAdmin = ["admin", "staff", "superadmin"].includes(user.role);
  const route = adminNavigation
    .flatMap((group) => group.items)
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((left, right) => right.href.length - left.href.length)[0];
  const hasPermission =
    user.role === "superadmin" ||
    (route && !route.superadminOnly && user.permissions?.includes(route.permission) === true);

  if (!isAdmin || !route || !hasPermission) {
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-h2 font-medium">Admin access denied</h1>
        <p className="mt-3 text-body text-muted">
          Your account does not have permission to view this section.
        </p>
        <Link href="/admin/login" className="mt-6 inline-block text-accent underline">
          Sign in with an admin account
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-page lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <AdminSidebar className="sticky top-0 hidden h-dvh lg:flex" />

      <div className="flex min-w-0 flex-col">
        <AdminTopbar onOpenMenu={() => setNavOpen(true)} />
        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>

      <Drawer
        open={navOpen}
        onClose={() => setNavOpen(false)}
        title="Admin menu"
        side="left"
        bodyClassName="p-0"
      >
        <AdminSidebar onNavigate={() => setNavOpen(false)} className="min-h-full" />
      </Drawer>
    </div>
  );
}
