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
      <div className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-slate-200/90 bg-white px-4 py-4 shadow-[0_1px_3px_rgb(15_23_42/0.04),0_12px_28px_-20px_rgb(15_23_42/0.16)] transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-[#4F46E5]/45 hover:shadow-[0_14px_30px_-14px_rgb(79_70_229/0.18)]">
        <div className="flex items-center gap-3.5">
          {Icon ? (
            <span
              className={cn(
                "inline-flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-slate-900/5 transition-transform duration-300 group-hover:scale-105",
                iconTone,
              )}
            >
              <Icon aria-hidden="true" className="size-5" />
            </span>
          ) : null}
          <div>
            <p className="text-[12px] font-medium text-slate-500">{label}</p>
            <p className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums">
              {value}
            </p>
          </div>
        </div>
        <span className="flex size-7 items-center justify-center rounded-full bg-slate-50 text-slate-400 transition-all duration-300 group-hover:translate-x-0.5 group-hover:bg-indigo-50 group-hover:text-[#4F46E5]">
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </span>
      </div>
    );
    return href ? <Link href={href}>{content}</Link> : content;
  }

  const pct = Number(changePct ?? 0);
  const isPositive = pct >= 0;

  const kpiContent = (
    <div className="group relative h-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgb(15_23_42/0.04),0_12px_28px_-20px_rgb(15_23_42/0.16)] transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-[#4F46E5]/45 hover:shadow-[0_16px_34px_-16px_rgb(79_70_229/0.18)]">
      <div className="flex items-start gap-3.5">
        {Icon ? (
          <span
            className={cn(
              "inline-flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-slate-900/5 transition-transform duration-300 group-hover:scale-105",
              iconTone,
            )}
          >
            <Icon aria-hidden="true" className="size-5" />
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium text-slate-500">{label}</p>
          <p className="mt-1 truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
          {changePct !== undefined ? (
            <div className="mt-2 flex items-center gap-1.5 text-[11px]">
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold tabular-nums",
                  isPositive
                    ? "bg-emerald-50 text-[#10B981]"
                    : "bg-rose-50 text-[#EF4444]",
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
