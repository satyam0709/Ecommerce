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
        "flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-[border-color,box-shadow] duration-300 hover:border-slate-300 hover:shadow-md",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {Icon ? <Icon aria-hidden="true" className={cn("size-4.5", iconClassName)} /> : null}
            <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
          </div>
          {subtitle ? <p className="mt-0.5 text-[12px] text-slate-500">{subtitle}</p> : null}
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
