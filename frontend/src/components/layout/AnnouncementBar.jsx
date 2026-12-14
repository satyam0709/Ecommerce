"use client";
import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Container } from "@/components/ui/Container";
import { money } from "@/lib/format";
import { useSiteSettings } from "@/lib/site-settings";

const STORAGE_KEY = "loom_line_announcement_dismissed";

export function AnnouncementBar() {
  const site = useSiteSettings();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "true") {
        setDismissed(true);
      }
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, []);

  useEffect(() => {
    const announcementHeight = dismissed ? "0px" : "36px";
    document.documentElement.style.setProperty("--announcement-h", announcementHeight);
    document.documentElement.style.setProperty(
      "--header-offset",
      `calc(72px + ${announcementHeight})`,
    );
    return () => {
      document.documentElement.style.removeProperty("--announcement-h");
      document.documentElement.style.removeProperty("--header-offset");
    };
  }, [dismissed]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // Ignore storage errors in restricted environments.
    }
  };

  if (dismissed) {
    return null;
  }

  const threshold = Number(site.freeShippingThreshold ?? 999);
  const currencySymbol = site.currencySymbol || "₹";
  const thresholdLabel =
    threshold > 0
      ? Number.isInteger(threshold)
        ? `${currencySymbol}${threshold.toLocaleString("en-IN")}`
        : money(threshold, site.currency || "INR")
      : "₹999";

  return (
    <div
      role="region"
      aria-label="Store announcement"
      className="relative z-40 border-b border-accent-hover/30 bg-accent text-on-accent"
    >
      <Container className="relative flex min-h-9 items-center justify-between gap-2 px-3 py-1.5 pr-11 text-[11px] sm:px-6 sm:pr-14 sm:text-body-sm lg:px-8 lg:pr-16">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="shrink-0 rounded-full bg-highlight-surface px-2 py-0.5 text-[9px] font-bold tracking-wider text-charcoal uppercase sm:px-2.5 sm:text-[10px]">
            FREE DELIVERY
          </span>
          <span className="truncate font-medium text-on-accent">
            On orders over {thresholdLabel}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 pr-4 sm:pr-5">
          <span className="hidden text-on-accent/85 sm:inline">New arrivals are here.</span>
          <Link
            href="/shop?sort=latest"
            className="group inline-flex items-center gap-1 font-semibold tracking-wide whitespace-nowrap text-on-accent underline decoration-white/80 underline-offset-4 transition-colors hover:text-highlight-surface hover:decoration-highlight-surface"
          >
            <span>SHOP NOW</span>
            <ArrowRight
              aria-hidden="true"
              className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </Link>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss announcement"
          className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-on-accent/80 transition-colors hover:bg-white/15 hover:text-on-accent sm:right-3"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      </Container>
    </div>
  );
}
