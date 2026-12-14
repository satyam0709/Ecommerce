"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { siteConfig } from "@/constants/site";
import { apiGet } from "@/lib/api";
import { useRealtimeSync, useSocketEvent } from "@/lib/realtime";

const DEFAULT_TICKER = {
  enabled: true,
  text: "NEW SEASON • UP TO 30% OFF • SHOP NOW • SALE • FREE DELIVERY ON ORDERS OVER ₹999",
  bgColor: "#b5472b",
  textColor: "#ffffff",
  accentColor: "#c9993f",
  linkLabel: "SHOP NOW",
  linkUrl: "/shop?discounted=true",
  direction: "rtl",
  speedSeconds: 26,
};

const fallback = {
  name: siteConfig.name,
  tagline: siteConfig.tagline,
  description: siteConfig.description,
  announcement: siteConfig.announcement,
  logo: "",
  favicon: "",
  email: siteConfig.contact.email,
  phone: siteConfig.contact.phone,
  address: siteConfig.contact.address,
  currency: "INR",
  currencySymbol: "₹",
  freeShippingThreshold: 999,
  social: {},
  ticker: DEFAULT_TICKER,
};

const SiteSettingsContext = createContext(fallback);

function normalize(data) {
  const site = data?.site ?? {};
  const shipping = data?.shipping ?? {};
  const ticker = data?.ticker ?? {};
  return {
    ...fallback,
    ...site,
    email: site.email || fallback.email,
    phone: site.phone || fallback.phone,
    address: site.address || fallback.address,
    freeShippingThreshold: Number(shipping.freeShippingThreshold ?? fallback.freeShippingThreshold),
    social: {
      facebook: site.facebook || "",
      instagram: site.instagram || "",
      twitter: site.twitter || "",
      youtube: site.youtube || "",
    },
    ticker: {
      ...DEFAULT_TICKER,
      ...ticker,
      enabled: ticker.enabled !== false,
      speedSeconds: Number(ticker.speedSeconds ?? DEFAULT_TICKER.speedSeconds) || 26,
    },
  };
}

export function SiteSettingsProvider({ children }) {
  const [settings, setSettings] = useState(fallback);
  const fetchSettings = useCallback(() => {
    let cancelled = false;
    void apiGet("/settings")
      .then((data) => {
        if (!cancelled) {
          setSettings(normalize(data));
        }
      })
      .catch(() => {
        // Keep the safe defaults when the API is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => fetchSettings(), [fetchSettings]);
  useRealtimeSync(fetchSettings, { intervalMs: 20000 });
  useSocketEvent("ticker:updated", (nextTicker) => {
    if (!nextTicker || typeof nextTicker !== "object") return;
    setSettings((prev) => ({
      ...prev,
      ticker: {
        ...DEFAULT_TICKER,
        ...nextTicker,
        enabled: nextTicker.enabled !== false,
        speedSeconds: Number(nextTicker.speedSeconds ?? DEFAULT_TICKER.speedSeconds) || 26,
      },
    }));
  });

  const value = useMemo(() => settings, [settings]);
  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
