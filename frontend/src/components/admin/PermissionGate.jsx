"use client";
import { useAuth } from "@/lib/auth";

export function PermissionGate({ permission, superadminOnly = false, fallback = null, children }) {
  const { user } = useAuth();
  if (!user) return fallback;
  if (user.role === "superadmin") return children;
  if (superadminOnly) return fallback;
  if (!permission || user.permissions?.includes(permission) === true) {
    return children;
  }
  return fallback;
}
