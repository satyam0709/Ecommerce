"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const CornerMascot = dynamic(() => import("./CornerMascot").then((mod) => mod.CornerMascot), {
  ssr: false,
});

const DESKTOP_MEDIA = "(min-width: 768px)";

export function DeferredMascot() {
  const [isDesktop, setIsDesktop] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_MEDIA);
    const updateMatch = () => setIsDesktop(media.matches);
    updateMatch();

    media.addEventListener("change", updateMatch);
    return () => media.removeEventListener("change", updateMatch);
  }, []);

  useEffect(() => {
    if (!isDesktop) return undefined;

    let idleHandle = null;
    let timeoutHandle = null;

    const scheduleMount = () => {
      if (typeof window.requestIdleCallback === "function") {
        idleHandle = window.requestIdleCallback(() => setIsReady(true), { timeout: 2000 });
      } else {
        timeoutHandle = window.setTimeout(() => setIsReady(true), 1200);
      }
    };

    if (document.readyState === "complete") {
      scheduleMount();
    } else {
      window.addEventListener("load", scheduleMount, { once: true });
    }

    return () => {
      window.removeEventListener("load", scheduleMount);
      if (idleHandle !== null && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== null) {
        window.clearTimeout(timeoutHandle);
      }
    };
  }, [isDesktop]);

  if (!isDesktop || !isReady) {
    return null;
  }

  return <CornerMascot />;
}
