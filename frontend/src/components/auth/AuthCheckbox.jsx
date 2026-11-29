import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function AuthCheckbox({ id, error, className, children, ...props }) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="group flex cursor-pointer items-start gap-3 text-body text-ink"
      >
        <input
          id={id}
          type="checkbox"
          className="sr-only"
          aria-invalid={error ? true : undefined}
          {...props}
        />
        <span
          className={cn(
            "mt-px flex size-6 shrink-0 items-center justify-center rounded-md border border-line-strong bg-surface text-on-accent transition-colors",
            "group-has-[:checked]:border-accent group-has-[:checked]:bg-accent",
            "group-has-[:focus-visible]:ring-2 group-has-[:focus-visible]:ring-accent group-has-[:focus-visible]:ring-offset-2",
            error && "border-danger",
          )}
        >
          <Check
            aria-hidden="true"
            className="size-4 opacity-0 transition-opacity group-has-[:checked]:opacity-100"
          />
        </span>
        <span>{children}</span>
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-body-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
