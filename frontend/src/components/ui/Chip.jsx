import { cn } from "@/lib/utils/cn";
export function Chip({ tone = "default", className, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-label-sm",
        tone === "default" ? "bg-section text-ink" : "bg-accent-soft text-accent",
        className,
      )}
      {...props}
    />
  );
}
