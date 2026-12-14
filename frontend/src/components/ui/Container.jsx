import { cn } from "@/lib/utils/cn";
export function Container({ children, className }) {
  return (
    <div className={cn("mx-auto w-full max-w-7xl px-4 md:px-8", className)}>
      {children}
    </div>
  );
}
