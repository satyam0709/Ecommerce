import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";
import { fieldStyles } from "./Input";
export const Textarea = forwardRef(function Textarea({ className, rows = 4, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn("min-h-36 resize-y rounded-lg px-4 py-3 text-body", fieldStyles, className)}
      {...props}
    />
  );
});
