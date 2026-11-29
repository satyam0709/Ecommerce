"use client";
import { useEffect, useRef } from "react";

const CHANNEL_NAME = "loom-line-sync";

/**
 * Broadcasts a storefront sync signal across tabs and within the current window
 * whenever data mutates (admin edits, cart/wishlist updates, auth changes).
 */
export function notifyStorefrontSync(topic = "all") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CHANNEL_NAME, { detail: { topic, ts: Date.now() } }));
  if ("BroadcastChannel" in window) {
    try {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ topic, ts: Date.now() });
      ch.close();
    } catch {
      // Ignore BroadcastChannel errors in restricted contexts
    }
  }
}

/**
 * Subscribes a callback to realtime storefront updates:
 * - Cross-tab BroadcastChannel & same-tab CustomEvent mutations
 * - Window focus & visibilitychange (tab becomes active)
 * - Periodic background polling while visible
 */
export function useRealtimeSync(onSync, { intervalMs = 15000, enabled = true } = {}) {
  const cbRef = useRef(onSync);
  cbRef.current = onSync;

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const trigger = () => {
      cbRef.current?.();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") trigger();
    };

    window.addEventListener(CHANNEL_NAME, trigger);
    window.addEventListener("focus", trigger);
    document.addEventListener("visibilitychange", onVisibility);

    let ch = null;
    if ("BroadcastChannel" in window) {
      try {
        ch = new BroadcastChannel(CHANNEL_NAME);
        ch.onmessage = trigger;
      } catch {
        ch = null;
      }
    }

    const timer =
      intervalMs > 0
        ? window.setInterval(() => {
            if (document.visibilityState === "visible") trigger();
          }, intervalMs)
        : null;

    return () => {
      window.removeEventListener(CHANNEL_NAME, trigger);
      window.removeEventListener("focus", trigger);
      document.removeEventListener("visibilitychange", onVisibility);
      if (ch) ch.close();
      if (timer !== null) window.clearInterval(timer);
    };
  }, [intervalMs, enabled]);
}
