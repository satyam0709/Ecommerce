"use client";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useIsMounted } from "@/hooks/useIsMounted";
import { cn } from "@/lib/utils/cn";
const ToastContext = createContext(null);
const variantStyles = {
  success: { icon: <CheckCircle2 aria-hidden="true" className="size-5" />, accent: "text-success" },
  error: { icon: <XCircle aria-hidden="true" className="size-5" />, accent: "text-danger" },
  info: { icon: <Info aria-hidden="true" className="size-5" />, accent: "text-accent" },
};
export function ToastProvider({ children }) {
  const mounted = useIsMounted();
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);
  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);
  const toast = useCallback(
    (input) => {
      const item = {
        id: crypto.randomUUID(),
        title: input.title,
        description: input.description,
        variant: input.variant ?? "info",
        duration: input.duration ?? 4000,
      };
      setToasts((current) => [...current, item]);
      if (item.duration > 0) {
        const timer = setTimeout(() => dismiss(item.id), item.duration);
        timersRef.current.set(item.id, timer);
      }
    },
    [dismiss],
  );
  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {mounted
        ? createPortal(
            <div
              aria-live="polite"
              aria-atomic="false"
              className="fixed inset-x-3 bottom-3 z-[60] flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-full sm:max-w-sm"
            >
              {toasts.map((item) => {
                const variant = variantStyles[item.variant];
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 rounded-md border border-line bg-surface p-4 shadow-float"
                  >
                    <span className={cn("mt-0.5 shrink-0", variant.accent)}>{variant.icon}</span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-label-md text-ink">{item.title}</p>
                      {item.description ? (
                        <p className="text-body-sm text-muted">{item.description}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      aria-label="Dismiss notification"
                      onClick={() => dismiss(item.id)}
                      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-accent-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <X aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}
