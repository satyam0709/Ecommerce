"use client";
import { X } from "lucide-react";
import { useId } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "@/hooks/useDialog";
import { useIsMounted } from "@/hooks/useIsMounted";
import { cn } from "@/lib/utils/cn";
const sizeStyles = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-3xl",
};
export function Modal({ open, onClose, title, description, size = "md", children, footer }) {
  const mounted = useIsMounted();
  const panelRef = useDialog({ open, onClose });
  const titleId = useId();
  const descriptionId = useId();
  if (!mounted || !open) {
    return null;
  }
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-inverse/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          "relative w-full rounded-lg border border-line bg-surface p-6 shadow-float",
          sizeStyles[size],
        )}
      >
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-1.5">
            <h2 id={titleId} className="text-h3">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="text-body text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="mt-6">{children}</div>
        {footer ? <div className="mt-6 flex justify-end gap-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
