import Link from "next/link";
import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";
const baseStyles =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:pointer-events-none disabled:opacity-50";
const variantStyles = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:border-accent hover:text-accent",
  tertiary: "text-ink underline-offset-4 hover:text-accent hover:underline",
  ghost: "text-ink hover:bg-accent-soft",
  danger: "bg-danger text-white hover:bg-danger/90",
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
