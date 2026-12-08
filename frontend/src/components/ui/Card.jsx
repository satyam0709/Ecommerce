import { cn } from "@/lib/utils/cn";
const variantStyles = {
  surface:
    "border border-line/80 bg-surface text-ink shadow-[0_1px_2px_rgb(36_36_32/0.04),0_16px_40px_-32px_rgb(36_36_32/0.3)]",
  muted: "border border-accent/15 bg-accent-soft/70 text-ink",
  inverse: "border border-transparent bg-inverse text-on-inverse shadow-sm",
  plain: "bg-transparent",
};
const paddingStyles = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-5 sm:p-7 lg:p-8",
};
export function Card({ variant = "surface", padding = "md", className, ...props }) {
  return (
    <div
      className={cn("rounded-2xl", variantStyles[variant], paddingStyles[padding], className)}
      {...props}
    />
  );
}
