"use client";
import { cn } from "@/lib/utils/cn";

export function StatusBadge({ status, className }) {
  const raw = String(status ?? "Pending");
  const lower = raw.toLowerCase();

  let styles = {
    pill: "bg-amber-50 text-amber-700 border-amber-200/80",
    dot: "bg-[#F59E0B]",
    label: raw === "Order Placed" ? "Pending" : raw,
  };

  if (["delivered", "completed", "paid", "captured", "active", "approved"].includes(lower)) {
    styles = {
      pill: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      dot: "bg-[#10B981]",
      label: lower === "delivered" ? "Completed" : raw,
    };
  } else if (["cancelled", "failed", "rejected", "blocked", "inactive"].includes(lower)) {
    styles = {
      pill: "bg-rose-50 text-rose-700 border-rose-200/80",
      dot: "bg-[#EF4444]",
      label: raw,
    };
  } else if (["shipped", "out for delivery", "processing", "packed", "order confirmed"].includes(lower)) {
    styles = {
      pill: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
      dot: "bg-[#4F46E5]",
      label: raw,
    };
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        styles.pill,
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", styles.dot)} />
      {styles.label}
    </span>
  );
}
