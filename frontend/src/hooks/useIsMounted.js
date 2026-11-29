"use client";
import { useSyncExternalStore } from "react";
const subscribe = () => () => {};
/**
 * Returns false during server rendering and hydration, then true on the client.
 * Used to defer portals until the DOM is available without a setState effect.
 */
export function useIsMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
