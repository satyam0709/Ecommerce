import { cn } from "@/lib/utils/cn";
export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-sand/70", className)}
      {...props}
    />
  );
}
