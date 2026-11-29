import { cn } from "@/lib/utils/cn";
const variantStyles = {
  surface: "border border-line bg-surface text-ink",
  muted: "border border-line bg-accent-soft text-ink",
  inverse: "border border-transparent bg-inverse text-on-inverse",
  plain: "bg-transparent",
};
const paddingStyles = {
  none: "",
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
};
export function Card({ variant = "surface", padding = "md", className, ...props }) {
  return (
    <div
      className={cn("rounded-md", variantStyles[variant], paddingStyles[padding], className)}
      {...props}
    />
  );
}
