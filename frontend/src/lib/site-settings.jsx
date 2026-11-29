"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { siteConfig } from "@/constants/site";
import { apiGet } from "@/lib/api";
import { useRealtimeSync } from "@/lib/realtime";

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
};

const SiteSettingsContext = createContext(fallback);

function normalize(data) {
  const site = data?.site ?? {};
  const shipping = data?.shipping ?? {};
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

  const value = useMemo(() => settings, [settings]);
  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
