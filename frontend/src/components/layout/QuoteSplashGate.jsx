"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const LAST_QUOTE_STORAGE_KEY = "loom_line_last_quote_id";
const DISPLAY_DURATION_MS = 3800;
const REDUCED_DISPLAY_DURATION_MS = 2000;
const EXIT_DURATION_MS = 700;
const REDUCED_EXIT_DURATION_MS = 120;

function pickRandomQuote(quotes) {
  if (!Array.isArray(quotes) || quotes.length === 0) return null;
  if (quotes.length === 1) return quotes[0];

  let lastId = null;
  try {
    lastId = window.sessionStorage.getItem(LAST_QUOTE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts.
  }

  let index = Math.floor(Math.random() * quotes.length);
  if (lastId !== null && String(quotes[index]?.id) === lastId) {
    const offset = 1 + Math.floor(Math.random() * (quotes.length - 1));
    index = (index + offset) % quotes.length;
  }

  const chosen = quotes[index];
  try {
    if (chosen?.id !== undefined) {
      window.sessionStorage.setItem(LAST_QUOTE_STORAGE_KEY, String(chosen.id));
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }

  return chosen;
}

/**
 * Full-screen editorial quote splash shown on initial page open or browser refresh.
 * Keeps underlying storefront content blurred and hidden until the quote transitions out.
 */
export function QuoteSplashGate({ children }) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [phase, setPhase] = useState("entering"); // entering | visible | exiting | done
  const [quote, setQuote] = useState(null);
  const dismissedRef = useRef(false);
  const exitTimerRef = useRef(null);
  const autoTimerRef = useRef(null);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;

    if (autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }

    setPhase("exiting");
    const exitDelay = prefersReducedMotion ? REDUCED_EXIT_DURATION_MS : EXIT_DURATION_MS;
    exitTimerRef.current = window.setTimeout(() => {
      setPhase("done");
    }, exitDelay);
  }, [prefersReducedMotion]);

  useEffect(() => {
    const controller = new AbortController();
    let rafId = 0;

    async function loadQuote() {
      try {
        const res = await fetch("/quotes.json", {
          signal: controller.signal,
          cache: "force-cache",
        });
        if (!res.ok) throw new Error("Failed to load quotes");
        const data = await res.json();
        const selected = pickRandomQuote(data);

        if (!selected || controller.signal.aborted) {
          dismiss();
          return;
        }

        setQuote(selected);
        rafId = window.requestAnimationFrame(() => {
          if (!controller.signal.aborted && !dismissedRef.current) {
            setPhase("visible");
          }
        });
      } catch (err) {
        if (err?.name !== "AbortError") {
          dismiss();
        }
      }
    }

    void loadQuote();

    return () => {
      controller.abort();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [dismiss]);

  useEffect(() => {
    if (phase !== "visible") return undefined;

    const duration = prefersReducedMotion ? REDUCED_DISPLAY_DURATION_MS : DISPLAY_DURATION_MS;
    autoTimerRef.current = window.setTimeout(dismiss, duration);

    return () => {
      if (autoTimerRef.current) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [phase, prefersReducedMotion, dismiss]);

  useEffect(() => {
    if (phase === "done") {
      gsap.registerPlugin(ScrollTrigger);
      const raf = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
      return () => window.cancelAnimationFrame(raf);
    }

    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        dismiss();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      root.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [phase, dismiss]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
  }, []);

  const isSplashMounted = phase !== "done";
  const isBackgroundHidden = phase === "entering" || phase === "visible";
  const isOverlayVisible = phase === "entering" || phase === "visible";
  const isQuoteShown = phase === "visible";
  const displayDuration = prefersReducedMotion ? REDUCED_DISPLAY_DURATION_MS : DISPLAY_DURATION_MS;

  return (
    <>
      <div
        aria-hidden={isBackgroundHidden ? "true" : undefined}
        inert={isSplashMounted}
        className={
          isSplashMounted
            ? [
                "transition-[opacity,filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,filter]",
                isBackgroundHidden
                  ? "pointer-events-none select-none opacity-0 blur-2xl"
                  : "opacity-100 blur-0",
              ].join(" ")
            : undefined
        }
      >
        {children}
      </div>

      {isSplashMounted ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Opening quote"
          onClick={dismiss}
          className={[
            "fixed inset-0 z-[100] flex cursor-pointer items-center justify-center px-6",
            "bg-page/92 backdrop-blur-2xl",
            "transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
            isOverlayVisible ? "opacity-100" : "pointer-events-none opacity-0",
          ].join(" ")}
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 42%, rgb(216 203 184 / 0.34), transparent 68%)",
          }}
        >
          <div
            className={[
              "mx-auto flex w-full max-w-2xl flex-col items-center text-center",
              "transition-[opacity,transform,filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
              isQuoteShown
                ? "translate-y-0 scale-100 opacity-100 blur-0"
                : phase === "exiting"
                  ? "-translate-y-3 scale-[0.985] opacity-0 blur-sm"
                  : "translate-y-4 scale-[0.99] opacity-0 blur-sm",
            ].join(" ")}
          >
            {quote ? (
              <>
                <span className="text-label-sm tracking-[0.24em] text-subtle uppercase">
                  {quote.category}
                </span>

                <blockquote className="mt-6 text-h2 font-medium tracking-tight text-ink md:text-h1 md:leading-[1.12]">
                  &ldquo;{quote.quote}&rdquo;
                </blockquote>

                <div
                  aria-hidden="true"
                  className="mt-8 h-[2px] w-24 overflow-hidden rounded-full bg-line"
                >
                  <div
                    className={
                      isQuoteShown
                        ? "animate-quote-progress h-full w-full origin-left bg-accent"
                        : "h-full w-full origin-left scale-x-0 bg-accent"
                    }
                    style={{
                      animationDuration: `${displayDuration}ms`,
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    dismiss();
                  }}
                  className="mt-6 rounded-full border border-line-strong bg-surface/70 px-5 py-2 text-label-sm tracking-[0.16em] text-muted uppercase backdrop-blur-sm transition-colors hover:border-ink/40 hover:text-ink"
                >
                  Enter Store
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
