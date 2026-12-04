"use client";
import { createContext, useCallback, useContext, useMemo, useState } from "react";

function toInputDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeDatePreset(preset) {
  const now = new Date();
  if (preset === "all") {
    return { preset: "all", from: "", to: "" };
  }
  if (preset === "7d") {
    const start = new Date(now.getTime() - 6 * 86_400_000);
    return { preset: "7d", from: toInputDate(start), to: toInputDate(now) };
  }
  if (preset === "30d") {
    const start = new Date(now.getTime() - 29 * 86_400_000);
    return { preset: "30d", from: toInputDate(start), to: toInputDate(now) };
  }
  if (preset === "year") {
    const start = new Date(now.getFullYear(), 0, 1);
    const end = new Date(now.getFullYear(), 11, 31);
    return { preset: "year", from: toInputDate(start), to: toInputDate(end) };
  }
  // Default: current calendar month (e.g. Dec 1, 2026 – Dec 31, 2026)
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { preset: "month", from: toInputDate(monthStart), to: toInputDate(monthEnd) };
}

export function formatAdminRange(from, to, preset) {
  if (preset === "all" || (!from && !to)) return "All Time";
  const fmt = (val) =>
    val
      ? new Date(`${val}T00:00:00`).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "";
  if (from && to) return `${fmt(from)} – ${fmt(to)}`;
  return fmt(from || to);
}

const AdminFilterContext = createContext(null);

export function AdminFilterProvider({ children }) {
  const [range, setRange] = useState(() => computeDatePreset("month"));

  const applyPreset = useCallback((presetKey) => {
    if (presetKey === "custom") {
      setRange((curr) => ({ ...curr, preset: "custom" }));
      return;
    }
    setRange(computeDatePreset(presetKey));
  }, []);

  const setCustomDates = useCallback((from, to) => {
    setRange({ preset: "custom", from, to });
  }, []);

  const queryString = useMemo(() => {
    const sp = new URLSearchParams();
    if (range.from) sp.set("from", range.from);
    if (range.to) sp.set("to", range.to);
    return sp.toString();
  }, [range.from, range.to]);

  const value = useMemo(
    () => ({
      ...range,
      label: formatAdminRange(range.from, range.to, range.preset),
      queryString,
      applyPreset,
      setCustomDates,
    }),
    [range, queryString, applyPreset, setCustomDates],
  );

  return <AdminFilterContext.Provider value={value}>{children}</AdminFilterContext.Provider>;
}

export function useAdminFilter() {
  const ctx = useContext(AdminFilterContext);
  if (!ctx) {
    const fallback = computeDatePreset("month");
    return {
      ...fallback,
      label: formatAdminRange(fallback.from, fallback.to, fallback.preset),
      queryString: "",
      applyPreset: () => {},
      setCustomDates: () => {},
    };
  }
  return ctx;
}
