import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils/cn";

export function AuthInput({ icon: Icon, trailing, className, ...props }) {
  return (
    <div className="relative">
      {Icon ? (
        <Icon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink/70"
        />
      ) : null}
      <Input
        {...props}
        className={cn(
          "h-14 rounded-lg border-line-strong bg-surface/70 pl-12 text-body shadow-none placeholder:text-subtle",
          trailing ? "pr-12" : "pr-4",
          className,
        )}
      />
      {trailing ? (
        <div className="absolute top-1/2 right-2 -translate-y-1/2">{trailing}</div>
      ) : null}
    </div>
  );
}
