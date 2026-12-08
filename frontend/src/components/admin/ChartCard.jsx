"use client";
import { AlertCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function ChartCard({
  icon: Icon,
  iconClassName = "text-[#4F46E5]",
  title,
  subtitle,
  action,
  loading = false,
  error = "",
  onRetry,
  empty = false,
  emptyMessage = "No data available for the selected range.",
  className,
  bodyClassName,
  children,
}) {
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgb(15_23_42/0.04),0_16px_34px_-22px_rgb(15_23_42/0.16)] transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-slate-300 hover:shadow-[0_18px_38px_-18px_rgb(15_23_42/0.2)]",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-start gap-2.5">
          {Icon ? (
            <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50/80 ring-1 ring-indigo-500/10">
              <Icon aria-hidden="true" className={cn("size-4", iconClassName)} />
            </span>
          ) : null}
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-[12px] text-slate-500">{subtitle}</p> : null}
          </div>
        </div>
        {action ? <div className="flex items-center gap-2">{action}</div> : null}
      </div>

      <div className={cn("mt-4 flex-1", bodyClassName)}>
        {loading ? (
          <div className="flex h-60 w-full animate-pulse items-center justify-center rounded-xl bg-slate-50">
            <span className="text-[12px] font-medium text-slate-400">Loading data…</span>
          </div>
        ) : error ? (
          <div className="flex h-60 flex-col items-center justify-center gap-2 rounded-xl border border-rose-100 bg-rose-50/40 p-4 text-center">
            <AlertCircle aria-hidden="true" className="size-5 text-rose-500" />
            <p className="text-[13px] font-medium text-rose-700">{error}</p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-50"
              >
                <RefreshCw aria-hidden="true" className="size-3.5" />
                Retry
              </button>
            ) : null}
          </div>
        ) : empty ? (
          <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center">
            <p className="text-[13px] text-slate-500">{emptyMessage}</p>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
