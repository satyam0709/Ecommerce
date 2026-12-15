"use client";
import { X } from "lucide-react";
import { useId } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "@/hooks/useDialog";
import { useIsMounted } from "@/hooks/useIsMounted";
import { cn } from "@/lib/utils/cn";
export function Drawer({ open, onClose, title, side = "right", bodyClassName, children, footer }) {
  const mounted = useIsMounted();
  const panelRef = useDialog({ open, onClose });
  const titleId = useId();
  if (!mounted || !open) {
    return null;
  }
  return createPortal(
    <div className="fixed inset-0 z-50">
      <div aria-hidden="true" className="absolute inset-0 bg-inverse/45" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "absolute inset-y-0 flex w-full max-w-sm flex-col border-line bg-surface shadow-float",
          side === "right" ? "right-0 border-l" : "left-0 border-r",
        )}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-5">
          <h2 id={titleId} className="text-h3">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close panel"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div
          data-lenis-prevent
          className={cn("flex-1 overflow-y-auto overscroll-contain", bodyClassName ?? "px-6 py-6")}
        >
          {children}
        </div>
        {footer ? <div className="border-t border-line px-6 py-5">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
