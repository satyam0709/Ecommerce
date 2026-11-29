import { cn } from "@/lib/utils/cn";
const variantStyles = {
  default: "bg-section text-ink",
  sale: "bg-highlight-soft text-highlight",
  new: "bg-accent text-on-accent",
  success: "bg-success/10 text-success",
  danger: "bg-danger/10 text-danger",
  warning: "bg-warning/15 text-warning",
  info: "bg-accent-soft text-accent",
  outline: "border border-line-strong text-muted",
  inverse: "bg-inverse text-on-inverse",
};
export function Badge({ variant = "default", className, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-label-sm uppercase tracking-[0.08em]",
        variantStyles[variant],
        className,
      )}
      {...props}
    />
  );
}
