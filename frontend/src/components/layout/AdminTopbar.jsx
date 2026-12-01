"use client";
import { Menu } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/IconButton";
import { useAuth } from "@/lib/auth";
export function AdminTopbar({ onOpenMenu }) {
  const { user, logout } = useAuth();
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-page px-4 lg:px-8">
      <div className="flex items-center gap-3">
        <IconButton aria-label="Open admin menu" onClick={onOpenMenu} className="lg:hidden">
          <Menu aria-hidden="true" className="size-5" />
        </IconButton>
        <p className="text-label-md text-muted">Admin panel</p>
      </div>
      <div className="flex items-center gap-3">
        <Link href="/" className="text-label-sm text-muted transition-colors hover:text-accent">
          View store
        </Link>
        <Badge variant="outline">v1.0</Badge>
        {user ? (
          <>
            <div className="hidden text-right sm:block">
              <p className="text-label-sm text-ink">{user.name}</p>
              <p className="text-label-sm text-subtle">{user.role}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="text-label-sm text-muted transition-colors hover:text-danger"
            >
              Sign out
            </button>
            <span className="flex size-9 items-center justify-center rounded-full bg-inverse text-label-sm text-on-inverse">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
          </>
        ) : (
          <Link href="/admin/login" className="text-label-sm text-accent hover:underline">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
