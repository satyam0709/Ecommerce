"use client";
import { useState } from "react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminTopbar } from "@/components/layout/AdminTopbar";
import { Drawer } from "@/components/ui/Drawer";
export function AdminShell({ children }) {
  const [navOpen, setNavOpen] = useState(false);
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
