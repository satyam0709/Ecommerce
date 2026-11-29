import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";
const variantStyles = {
  solid: "bg-accent text-on-accent hover:bg-accent-hover",
  outline: "border border-line-strong bg-surface text-ink hover:border-accent hover:text-accent",
  ghost: "text-ink hover:bg-accent-soft",
};
const sizeStyles = {
  sm: "size-9",
  md: "size-11",
};
export const IconButton = forwardRef(function IconButton(
  { variant = "ghost", size = "md", type = "button", className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:pointer-events-none disabled:opacity-50",
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    />
  );
});
