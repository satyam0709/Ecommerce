import Link from "next/link";
import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";
const baseStyles =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[transform,background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]";
const variantStyles = {
  primary:
    "bg-accent text-on-accent shadow-[0_6px_18px_-6px_rgb(181_71_43/0.4)] hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_10px_24px_-6px_rgb(181_71_43/0.5)] active:translate-y-0",
  secondary:
    "border border-line-strong bg-surface text-ink shadow-xs hover:-translate-y-0.5 hover:border-accent hover:text-accent hover:shadow-sm active:translate-y-0",
  tertiary: "text-ink underline-offset-4 hover:text-accent hover:underline",
  ghost: "text-ink hover:bg-accent-soft",
  danger:
    "bg-danger text-white shadow-sm hover:-translate-y-0.5 hover:bg-danger/90 hover:shadow-md active:translate-y-0",
};
const sizeStyles = {
  sm: "h-9 px-4 text-label-sm",
  md: "h-11 px-5 text-label-md",
  lg: "h-12 px-6 text-label-lg",
};
export const Button = forwardRef(function Button(
  { variant = "primary", size = "md", type = "button", className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
      {...props}
    />
  );
});
export function ButtonLink({
  href,
  children,
  variant = "primary",
  size = "md",
  className,
  prefetch,
}) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
    >
      {children}
    </Link>
  );
}
