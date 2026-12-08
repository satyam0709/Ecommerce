import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";
export const Radio = forwardRef(function Radio({ label, className, ...props }, ref) {
  return (
    <label
      className={cn(
        "inline-flex cursor-pointer items-center gap-2.5 text-body text-ink",
        className,
      )}
    >
      <input
        ref={ref}
        type="radio"
        className="size-4 shrink-0 rounded-full border-line accent-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/20 focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:cursor-not-allowed disabled:opacity-60"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
});
