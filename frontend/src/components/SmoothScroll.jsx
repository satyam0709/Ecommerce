"use client";

import Lenis from "lenis";
import { useEffect } from "react";

/**
 * Wrap your app once (inside app/layout.jsx) to get inertia scrolling.
 * Lenis still fires normal `scroll` events, so ScrollStory keeps working.
 */
export function SmoothScroll({ children }) {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    const lenis = new Lenis({
      lerp: 0.085, // lower = floatier, higher = snappier
      wheelMultiplier: 0.9,
      smoothWheel: true,
    });

    let id = 0;
    const raf = (time) => {
      lenis.raf(time);
      id = requestAnimationFrame(raf);
    };
    id = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
    };
  }, []);

  return children;
}