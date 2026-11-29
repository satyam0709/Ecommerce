import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";
export const fieldStyles =
  "w-full border border-line bg-surface text-ink placeholder:text-subtle transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/20";
export const Input = forwardRef(function Input({ className, type = "text", ...props }, ref) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn("h-11 rounded-full px-4 text-body", fieldStyles, className)}
      {...props}
    />
  );
});
