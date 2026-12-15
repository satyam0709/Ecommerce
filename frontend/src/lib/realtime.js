"use client";
import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { API_ORIGIN } from "@/lib/env";

const CHANNEL_NAME = "loom-line-sync";
const AUTH_CHANGED_EVENT = "ll-auth-changed";
const SOCKET_URL = API_ORIGIN;

const DEFAULT_SYNC_EVENTS = [
  "cart:updated",
  "order:placed",
  "order:status",
  "payment:confirmed",
  "payment:failed",
  "inventory:low-stock",
  "inventory:out-of-stock",
  "review:created",
  "review:published",
  "review:removed",
  "return:created",
  "contact:created",
  "ticker:updated",
  "home:updated",
  "settings:updated",
  "coupon:updated",
];

let sharedSocket = null;
let currentAccessToken = null;
let authListenerBound = false;

function bindAuthListener() {
  if (authListenerBound || typeof window === "undefined") return;
  authListenerBound = true;
  window.addEventListener(AUTH_CHANGED_EVENT, (event) => {
    const nextToken = event?.detail?.token ?? null;
    currentAccessToken = nextToken;
    if (!sharedSocket) return;
    if (nextToken) {
      if (sharedSocket.connected) {
        sharedSocket.emit("auth:refresh", { token: nextToken }, (ack) => {
          if (!ack?.ok) {
            sharedSocket?.disconnect();
            sharedSocket?.connect();
          }
        });
      } else {
        sharedSocket.auth = { token: nextToken };
        sharedSocket.connect();
      }
    } else {
      sharedSocket.auth = {};
      sharedSocket.disconnect();
    }
  });
}

/**
 * Returns the shared Socket.IO client instance, initializing it lazily in the browser.
 */
export function getRealtimeSocket() {
  if (typeof window === "undefined") return null;
  bindAuthListener();
  if (!sharedSocket) {
    sharedSocket = io(SOCKET_URL, {
      autoConnect: true,
      withCredentials: true,
      transports: ["websocket", "polling"],
      auth: (cb) => {
        cb(currentAccessToken ? { token: currentAccessToken } : {});
      },
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });
    sharedSocket.on("auth:revoked", () => {
      currentAccessToken = null;
      sharedSocket?.disconnect();
    });
  }
  return sharedSocket;
}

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
 * Subscribes to a specific Socket.IO event in the browser.
 */
export function useSocketEvent(eventName, handler, { enabled = true } = {}) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!enabled || !eventName || typeof window === "undefined") return;
    const socket = getRealtimeSocket();
    if (!socket) return;

    const listener = (payload) => {
      handlerRef.current?.(payload);
    };
    socket.on(eventName, listener);
    return () => {
      socket.off(eventName, listener);
    };
  }, [eventName, enabled]);
}

/**
 * Subscribes to lightweight public stock updates for a single product page.
 */
export function useProductStockSocket(productId, onStockChange, { enabled = true } = {}) {
  const cbRef = useRef(onStockChange);
  useEffect(() => {
    cbRef.current = onStockChange;
  }, [onStockChange]);

  useEffect(() => {
    if (!enabled || !productId || typeof window === "undefined") return;
    const socket = getRealtimeSocket();
    if (!socket) return;

    const subscribe = () => {
      socket.emit("product:subscribe", { productId });
    };
    const onStock = (payload) => {
      if (String(payload?.productId) === String(productId)) {
        cbRef.current?.(payload);
      }
    };

    if (socket.connected) {
      subscribe();
    }
    socket.on("connect", subscribe);
    socket.on("product:stock", onStock);

    return () => {
      socket.off("connect", subscribe);
      socket.off("product:stock", onStock);
      if (socket.connected) {
        socket.emit("product:unsubscribe", { productId });
      }
    };
  }, [productId, enabled]);
}

/**
 * Subscribes a callback to realtime storefront updates:
 * - Socket.IO real-time events
 * - Cross-tab BroadcastChannel & same-tab CustomEvent mutations
 * - Window focus & visibilitychange (tab becomes active)
 * - Periodic background polling fallback while visible
 */
export function useRealtimeSync(
  onSync,
  { intervalMs = 15000, enabled = true, events = DEFAULT_SYNC_EVENTS } = {},
) {
  const cbRef = useRef(onSync);
  useEffect(() => {
    cbRef.current = onSync;
  }, [onSync]);
  const eventsKey = events.join(",");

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

    const socket = getRealtimeSocket();
    const eventList = eventsKey ? eventsKey.split(",") : [];
    if (socket) {
      for (const evt of eventList) {
        socket.on(evt, trigger);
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
      if (socket) {
        for (const evt of eventList) {
          socket.off(evt, trigger);
        }
      }
      if (timer !== null) window.clearInterval(timer);
    };
  }, [intervalMs, enabled, eventsKey]);
}
