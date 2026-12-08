"use client";
import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function StatCard({
  label,
  value,
  changePct,
  changeLabel = "vs last period",
  icon: Icon,
  iconTone = "bg-indigo-50 text-[#4F46E5]",
  href,
  variant = "kpi",
  loading = false,
}) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="size-11 shrink-0 animate-pulse rounded-xl bg-slate-100" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-20 animate-pulse rounded bg-slate-100" />
            <div className="h-6 w-28 animate-pulse rounded bg-slate-200/70" />
          </div>
        </div>
      </div>
    );
  }

  if (variant === "status") {
    const content = (
      <div className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-sm transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-[#4F46E5]/40 hover:shadow-md">
        <div className="flex items-center gap-3.5">
          {Icon ? (
            <span
              className={cn(
                "inline-flex size-11 shrink-0 items-center justify-center rounded-xl",
                iconTone,
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
            </span>
          ) : null}
          <div>
            <p className="text-[12px] font-medium text-slate-500">{label}</p>
            <p className="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">{value}</p>
          </div>
        </div>
        <ArrowRight
          aria-hidden="true"
          className="size-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-[#4F46E5]"
        />
      </div>
    );
    return href ? <Link href={href}>{content}</Link> : content;
  }

  const pct = Number(changePct ?? 0);
  const isPositive = pct >= 0;

  const kpiContent = (
    <div className="group h-full rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-[#4F46E5]/40 hover:shadow-md">
      <div className="flex items-start gap-3.5">
        {Icon ? (
          <span
            className={cn(
              "inline-flex size-11 shrink-0 items-center justify-center rounded-xl",
              iconTone,
            )}
          >
            <Icon aria-hidden="true" className="size-5" />
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium text-slate-500">{label}</p>
          <p className="mt-1 truncate text-xl font-bold text-slate-900 tabular-nums">{value}</p>
          {changePct !== undefined ? (
            <div className="mt-1.5 flex items-center gap-1 text-[11px]">
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-semibold tabular-nums",
                  isPositive ? "text-[#10B981]" : "text-[#EF4444]",
                )}
              >
                {isPositive ? (
                  <TrendingUp aria-hidden="true" className="size-3" />
                ) : (
                  <TrendingDown aria-hidden="true" className="size-3" />
                )}
                {isPositive ? `+${pct}%` : `${pct}%`}
              </span>
              <span className="truncate text-slate-400">{changeLabel}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );

  return href ? (
    <Link href={href} className="block h-full">
      {kpiContent}
    </Link>
  ) : (
    kpiContent
  );
}
