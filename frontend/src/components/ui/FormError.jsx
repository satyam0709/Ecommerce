import { cn } from "@/lib/utils/cn";
export function FormError({ message, className }) {
  if (!message) {
    return null;
  }
  return (
    <p
      role="alert"
      className={cn(
        "rounded-md border border-danger/30 bg-danger/10 px-4 py-3 text-body text-danger",
        className,
      )}
    >
      {message}
    </p>
  );
}
