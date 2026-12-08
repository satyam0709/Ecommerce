import { cn } from "@/lib/utils/cn";
export function EmptyState({ icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-line-strong/80 bg-surface/80 px-6 py-14 text-center shadow-[0_10px_30px_-24px_rgb(36_36_32/0.18)] backdrop-blur-xs",
        className,
      )}
    >
      {icon ? (
        <div className="flex size-14 items-center justify-center rounded-2xl border border-accent/15 bg-accent-soft/80 text-accent shadow-2xs">
          {icon}
        </div>
      ) : null}
      <div className="space-y-1.5">
        <h3 className="text-h3 font-medium text-ink">{title}</h3>
        {description ? <p className="max-w-md text-body text-muted">{description}</p> : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
