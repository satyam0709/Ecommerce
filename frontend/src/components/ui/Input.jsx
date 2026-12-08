import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";
export const fieldStyles =
  "w-full border border-line-strong/70 bg-surface text-ink shadow-sm placeholder:text-subtle transition-[border-color,background-color,box-shadow] duration-200 hover:border-line-strong focus:border-accent focus:bg-surface focus:outline-none focus:ring-4 focus:ring-accent/10 disabled:cursor-not-allowed disabled:bg-section disabled:opacity-70 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15";
export const Input = forwardRef(function Input({ className, type = "text", ...props }, ref) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn("h-12 rounded-lg px-4 text-body", fieldStyles, className)}
      {...props}
    />
  );
});
