"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useSiteSettings } from "@/lib/site-settings";

function TickerAction({ label, url, accentColor }) {
  if (!label || !url) return null;
  const isExternal = /^https?:\/\//i.test(url);
  const badgeStyle = {
    backgroundColor: accentColor || "#c9993f",
    color: "#231f1c",
  };

  if (isExternal) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        style={badgeStyle}
        className="mx-3 inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase transition-transform duration-200 hover:scale-105"
      >
        <span>{label}</span>
        <ArrowRight aria-hidden="true" className="size-3" />
      </a>
    );
  }

  return (
    <Link
      href={url}
      style={badgeStyle}
      className="mx-3 inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase transition-transform duration-200 hover:scale-105"
    >
      <span>{label}</span>
      <ArrowRight aria-hidden="true" className="size-3" />
    </Link>
  );
}

export function AnnouncementBar() {
  const site = useSiteSettings();
  const reducedMotion = usePrefersReducedMotion();
  const [dismissedText, setDismissedText] = useState("");

  const ticker = site.ticker ?? {};
  const enabled = ticker.enabled !== false;
  const text = String(ticker.text ?? "").trim();
  const dismissed = Boolean(dismissedText && dismissedText === text);
  const visible = enabled && Boolean(text) && !dismissed;

  useEffect(() => {
    const announcementHeight = visible ? "38px" : "0px";
    document.documentElement.style.setProperty("--announcement-h", announcementHeight);
    document.documentElement.style.setProperty(
      "--header-offset",
      `calc(72px + ${announcementHeight})`,
    );
    gsap.registerPlugin(ScrollTrigger);
    const raf = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => {
      window.cancelAnimationFrame(raf);
      document.documentElement.style.removeProperty("--announcement-h");
      document.documentElement.style.removeProperty("--header-offset");
    };
  }, [visible]);

  if (!visible) {
    return null;
  }

  const speed = Math.min(60, Math.max(10, Number(ticker.speedSeconds) || 26));
  const isLtr = ticker.direction === "ltr";
  const animName = isLtr ? "topTickerLtr" : "topTickerRtl";
  const bgColor = ticker.bgColor || "#b5472b";
  const textColor = ticker.textColor || "#ffffff";
  const accentColor = ticker.accentColor || "#c9993f";

  const renderSegment = (keyPrefix) => (
    <span className="inline-flex shrink-0 items-center">
      {[0, 1, 2].map((idx) => (
        <span key={`${keyPrefix}-${idx}`} className="inline-flex shrink-0 items-center">
          <span className="px-4 text-[11px] font-bold tracking-[0.18em] uppercase sm:text-xs">
            {text}
          </span>
          <TickerAction
            label={ticker.linkLabel}
            url={ticker.linkUrl}
            accentColor={accentColor}
          />
          <span aria-hidden="true" className="px-2 opacity-60">
            ✦
          </span>
        </span>
      ))}
    </span>
  );

  return (
    <div
      role="region"
      aria-label="Store promotional ticker"
      style={{ backgroundColor: bgColor, color: textColor }}
      className="group relative z-40 flex h-[38px] items-center overflow-hidden border-b border-black/15"
    >
      <style>{`
        @keyframes topTickerRtl {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        @keyframes topTickerLtr {
          0% { transform: translateX(-50%); }
          100% { transform: translateX(0%); }
        }
      `}</style>

      {reducedMotion ? (
        <div className="mx-auto flex w-full max-w-7xl items-center justify-center truncate pr-11 pl-4 text-center sm:px-10">
          <span className="truncate text-[11px] font-bold tracking-[0.16em] uppercase sm:text-xs">
            {text}
          </span>
          <TickerAction
            label={ticker.linkLabel}
            url={ticker.linkUrl}
            accentColor={accentColor}
          />
        </div>
      ) : (
        <div
          style={{
            maskImage: "linear-gradient(to right, black calc(100% - 46px), transparent calc(100% - 30px))",
            WebkitMaskImage:
              "linear-gradient(to right, black calc(100% - 46px), transparent calc(100% - 30px))",
          }}
          className="flex w-full overflow-hidden pr-10"
        >
          <div
            className="flex w-max whitespace-nowrap group-hover:[animation-play-state:paused]"
            style={{ animation: `${animName} ${speed}s linear infinite` }}
          >
            {renderSegment("a")}
            <span aria-hidden="true" className="inline-flex shrink-0 items-center">
              {renderSegment("b")}
            </span>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setDismissedText(text)}
        aria-label="Dismiss announcement"
        style={{ backgroundColor: bgColor, color: textColor }}
        className="absolute top-1/2 right-1.5 z-10 flex size-7 -translate-y-1/2 items-center justify-center rounded-full shadow-2xs ring-1 ring-black/10 transition-opacity hover:opacity-90 sm:right-2.5"
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}
