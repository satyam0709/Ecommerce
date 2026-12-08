import { cn } from "@/lib/utils/cn";
const variantStyles = {
  surface:
    "border border-line/90 bg-surface text-ink shadow-[0_1px_3px_rgb(36_36_32/0.04),0_18px_42px_-28px_rgb(36_36_32/0.22)]",
  elevated:
    "border border-line/80 bg-gradient-to-b from-surface to-page/45 text-ink shadow-[0_2px_6px_rgb(36_36_32/0.05),0_22px_48px_-26px_rgb(36_36_32/0.26)]",
  muted: "border border-accent/20 bg-accent-soft/75 text-ink shadow-2xs",
  inverse: "border border-white/10 bg-inverse text-on-inverse shadow-md",
  plain: "bg-transparent",
};
const paddingStyles = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-7 lg:p-8",
};
export function Card({
  variant = "surface",
  padding = "md",
  interactive = false,
  className,
  ...props
}) {
  return (
    <div
      className={cn(
        "rounded-2xl transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        variantStyles[variant],
        paddingStyles[padding],
        interactive &&
          "hover:-translate-y-1 hover:border-accent/35 hover:shadow-[0_4px_12px_rgb(36_36_32/0.06),0_26px_54px_-24px_rgb(36_36_32/0.28)]",
        className,
      )}
      {...props}
    />
  );
}
