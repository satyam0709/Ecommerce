import { cn } from "@/lib/utils/cn";
const variantStyles = {
  default: "border border-line/80 bg-surface/95 text-ink shadow-2xs backdrop-blur-md",
  sale: "border border-accent/20 bg-accent text-on-accent shadow-2xs",
  new: "border border-accent/20 bg-accent text-on-accent shadow-2xs",
  bestseller: "border border-highlight/30 bg-highlight-soft/95 text-ink shadow-2xs backdrop-blur-md",
  success: "border border-success/20 bg-success/10 text-success",
  danger: "border border-danger/20 bg-danger/10 text-danger",
  warning: "border border-warning/25 bg-warning/15 text-warning",
  info: "border border-accent/20 bg-accent-soft text-accent",
  outline: "border border-line-strong bg-surface/60 text-muted",
  inverse: "border border-charcoal bg-inverse text-on-inverse shadow-2xs",
};
export function Badge({ variant = "default", className, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.11em] leading-4",
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
