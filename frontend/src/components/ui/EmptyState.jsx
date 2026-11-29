import { cn } from "@/lib/utils/cn";
export function EmptyState({ icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-md border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center",
        className,
      )}
    >
      {icon ? <div className="text-accent">{icon}</div> : null}
      <div className="space-y-1.5">
        <h3 className="text-h3">{title}</h3>
        {description ? <p className="max-w-md text-body text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
