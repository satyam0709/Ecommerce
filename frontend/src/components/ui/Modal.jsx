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
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6">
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
          "relative flex max-h-[calc(100dvh-1.5rem)] w-full flex-col overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-[0_24px_70px_-28px_rgb(36_36_32/0.35)] sm:max-h-[calc(100dvh-3rem)]",
          sizeStyles[size],
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-6 border-b border-line px-5 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0 space-y-1">
            <h2 id={titleId} className="text-h3">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="text-body-sm text-muted">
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
        <div
          data-lenis-prevent
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6 sm:py-6"
        >
          {children}
        </div>
        {footer ? (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-line bg-surface px-5 py-4 sm:gap-3 sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
