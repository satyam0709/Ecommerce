"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useSiteSettings } from "@/lib/site-settings";

const FRAME_COUNT = 96;

const getFrameSrc = (index) =>
  `/multi_pic_jacket/ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;

export function JacketScrollShowcase() {
  const site = useSiteSettings();
  const brandName = site.name || "Loom & Line";
  const reducedMotion = usePrefersReducedMotion();

  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const imagesRef = useRef(new Array(FRAME_COUNT));
  const currentFrameRef = useRef(0);
  const canvasMetricsRef = useRef({ width: 0, height: 0, dpr: 1 });

  const beat1Ref = useRef(null);
  const beat2Ref = useRef(null);
  const beat3Ref = useRef(null);
  const beat4Ref = useRef(null);
  const beat5Ref = useRef(null);
  const progressBarRef = useRef(null);

  const [loadedCount, setLoadedCount] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  const getDrawableFrame = useCallback((targetIndex) => {
    const images = imagesRef.current;
    const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, targetIndex));
    const exact = images[clamped];
    if (exact && exact.complete && exact.naturalWidth > 0) {
      return exact;
    }

    for (let offset = 1; offset < FRAME_COUNT; offset += 1) {
      const prev = clamped - offset;
      if (prev >= 0) {
        const candidate = images[prev];
        if (candidate && candidate.complete && candidate.naturalWidth > 0) {
          return candidate;
        }
      }
      const next = clamped + offset;
      if (next < FRAME_COUNT) {
        const candidate = images[next];
        if (candidate && candidate.complete && candidate.naturalWidth > 0) {
          return candidate;
        }
      }
    }

    return null;
  }, []);

  const drawFrame = useCallback(
    (frameIndex) => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      let { width, height, dpr } = canvasMetricsRef.current;
      if (!width || !height) {
        const rect = stage.getBoundingClientRect();
        width = rect.width;
        height = rect.height;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (!width || !height) return;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvasMetricsRef.current = { width, height, dpr };
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);

      const img = getDrawableFrame(frameIndex);
      if (!img) return;

      const isPortraitMobile = width < 768 && height > width;
      const baseScale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
      const mobileScale = Math.min(
        baseScale * 1.38,
        (height * 0.68) / img.naturalHeight,
      );
      const scale = isPortraitMobile ? Math.max(baseScale, mobileScale) : baseScale;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const offsetX = (width - drawW) / 2;
      const offsetY = isPortraitMobile ? (height - drawH) * 0.36 : (height - drawH) / 2;

      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    },
    [getDrawableFrame],
  );

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const rect = stage.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    if (!width || !height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvasMetricsRef.current = { width, height, dpr };

    drawFrame(currentFrameRef.current);
  }, [drawFrame]);

  useEffect(() => {
    let cancelled = false;
    let settled = 0;
    const totalToLoad = reducedMotion ? 1 : FRAME_COUNT;

    setLoadedCount(0);
    setIsLoaded(false);

    for (let i = 0; i < totalToLoad; i += 1) {
      const img = new window.Image();
      img.decoding = "async";
      imagesRef.current[i] = img;

      const handleSettle = (isSuccess) => {
        if (cancelled) return;
        settled += 1;
        setLoadedCount(settled);

        if (isSuccess && i === currentFrameRef.current) {
          drawFrame(i);
        } else if (isSuccess && i === 0 && !getDrawableFrame(currentFrameRef.current)) {
          drawFrame(0);
        }

        if (settled >= totalToLoad) {
          setIsLoaded(true);
          drawFrame(currentFrameRef.current);
        }
      };

      img.onload = () => handleSettle(true);
      img.onerror = () => handleSettle(false);
      img.src = getFrameSrc(i);
    }

    return () => {
      cancelled = true;
    };
  }, [drawFrame, getDrawableFrame, reducedMotion]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;

    resizeCanvas();

    const handleResize = () => {
      resizeCanvas();
      if (!reducedMotion) {
        ScrollTrigger.refresh();
      }
    };

    window.addEventListener("resize", handleResize);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
    observer?.observe(stage);

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [reducedMotion, resizeCanvas]);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const section = sectionRef.current;
    if (!section) return undefined;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const playhead = { frame: 0 };

      gsap.set(beat1Ref.current, { opacity: 1, y: 0 });
      gsap.set([beat2Ref.current, beat3Ref.current, beat4Ref.current, beat5Ref.current], {
        opacity: 0,
        y: 24,
      });
      if (beat5Ref.current) {
        beat5Ref.current.style.pointerEvents = "none";
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top 72px",
          end: "bottom bottom",
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
        onUpdate: () => {
          if (beat5Ref.current) {
            beat5Ref.current.style.pointerEvents = tl.progress() >= 0.9 ? "auto" : "none";
          }
        },
      });

      tl.to(
        playhead,
        {
          frame: FRAME_COUNT - 1,
          ease: "none",
          duration: 1,
          onUpdate: () => {
            const nextFrame = Math.round(playhead.frame);
            if (nextFrame !== currentFrameRef.current) {
              currentFrameRef.current = nextFrame;
              drawFrame(nextFrame);
            }
          },
        },
        0,
      );

      if (progressBarRef.current) {
        tl.fromTo(
          progressBarRef.current,
          { scaleX: 0 },
          { scaleX: 1, ease: "none", duration: 1 },
          0,
        );
      }

      // 0-15%: "[BRAND]. Engineered to be worn."
      tl.to(beat1Ref.current, { opacity: 0, y: -20, duration: 0.05, ease: "power2.in" }, 0.1);

      // 20-40%: "Weather-ready outer shell."
      tl.to(
        beat2Ref.current,
        {
          keyframes: [
            { opacity: 1, y: 0, duration: 0.05, ease: "power2.out" },
            { opacity: 1, y: 0, duration: 0.1, ease: "none" },
            { opacity: 0, y: -20, duration: 0.05, ease: "power2.in" },
          ],
        },
        0.2,
      );

      // 45-65%: "Warmth, layer by layer."
      tl.to(
        beat3Ref.current,
        {
          keyframes: [
            { opacity: 1, y: 0, duration: 0.05, ease: "power2.out" },
            { opacity: 1, y: 0, duration: 0.1, ease: "none" },
            { opacity: 0, y: -20, duration: 0.05, ease: "power2.in" },
          ],
        },
        0.45,
      );

      // 70-85%: "Every stitch with a purpose."
      tl.to(
        beat4Ref.current,
        {
          keyframes: [
            { opacity: 1, y: 0, duration: 0.05, ease: "power2.out" },
            { opacity: 1, y: 0, duration: 0.05, ease: "none" },
            { opacity: 0, y: -20, duration: 0.05, ease: "power2.in" },
          ],
        },
        0.7,
      );

      // 90-100%: "Assembled for you." + Shop Now
      tl.to(beat5Ref.current, { opacity: 1, y: 0, duration: 0.05, ease: "power2.out" }, 0.9);
    }, sectionRef);

    return () => {
      ctx.revert();
    };
  }, [drawFrame, reducedMotion]);

  const totalToLoad = reducedMotion ? 1 : FRAME_COUNT;
  const loadPercent = Math.min(100, Math.round((loadedCount / totalToLoad) * 100));

  if (reducedMotion) {
    return (
      <section
        ref={sectionRef}
        aria-label="Featured outerwear showcase"
        className="relative w-full border-b border-line bg-black text-cream"
      >
        <div
          ref={stageRef}
          className="relative h-[calc(100svh-72px)] min-h-[540px] w-full overflow-hidden bg-black"
        >
          <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35"
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-14 mx-auto flex max-w-4xl flex-col items-center px-6 text-center sm:bottom-16 lg:bottom-20">
            <h2 className="font-display text-[clamp(2.25rem,5.5vw,4.5rem)] leading-[0.98] font-bold tracking-[-0.04em] text-cream drop-shadow-md">
              {brandName}. Engineered to be worn.
            </h2>
            <div className="pointer-events-auto mt-6">
              <ButtonLink href="/shop" variant="primary" size="lg">
                <span>Shop Now</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>
          </div>

          <div
            aria-hidden={isLoaded}
            className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-black transition-opacity duration-500 ${
              isLoaded ? "opacity-0" : "opacity-100"
            }`}
          >
            <p className="text-xs font-semibold tracking-[0.25em] text-sand uppercase">
              Loading {loadPercent}%
            </p>
            <div className="mt-3 h-[2px] w-44 overflow-hidden rounded-full bg-cream/15">
              <div
                className="h-full bg-accent transition-[width] duration-150 ease-out"
                style={{ width: `${loadPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Featured outerwear showcase"
      className="relative h-[500vh] w-full border-b border-line bg-black text-cream"
    >
      <div
        ref={stageRef}
        className="sticky top-[72px] z-0 h-[calc(100svh-72px)] w-full overflow-hidden bg-black"
      >
        <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35"
        />

        {/* Beat 1: 0-15% */}
        <div
          ref={beat1Ref}
          className="pointer-events-none absolute inset-x-0 bottom-10 mx-auto flex max-w-4xl flex-col items-center px-5 text-center opacity-100 sm:bottom-16 sm:px-6 lg:bottom-20"
        >
          <h2 className="font-display text-[clamp(1.85rem,7vw,4.5rem)] leading-[1.02] font-bold tracking-[-0.04em] text-cream drop-shadow-md">
            {brandName}. Engineered to be worn.
          </h2>
          <div className="mt-4 inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] text-sand/85 uppercase sm:mt-6">
            <span>Scroll to explore</span>
            <ArrowDown aria-hidden="true" className="size-3.5 animate-bounce" />
          </div>
        </div>

        {/* Beat 2: 20-40% */}
        <div
          ref={beat2Ref}
          className="pointer-events-none absolute inset-x-0 bottom-12 mx-auto flex max-w-4xl flex-col items-center px-5 text-center opacity-0 sm:bottom-16 sm:px-6 lg:bottom-20"
        >
          <h2 className="font-display text-[clamp(1.75rem,6.5vw,4rem)] leading-[1.04] font-bold tracking-[-0.035em] text-cream drop-shadow-md">
            Weather-ready outer shell.
          </h2>
        </div>

        {/* Beat 3: 45-65% */}
        <div
          ref={beat3Ref}
          className="pointer-events-none absolute inset-x-0 bottom-12 mx-auto flex max-w-4xl flex-col items-center px-5 text-center opacity-0 sm:bottom-16 sm:px-6 lg:bottom-20"
        >
          <h2 className="font-display text-[clamp(1.75rem,6.5vw,4rem)] leading-[1.04] font-bold tracking-[-0.035em] text-cream drop-shadow-md">
            Warmth, layer by layer.
          </h2>
        </div>

        {/* Beat 4: 70-85% */}
        <div
          ref={beat4Ref}
          className="pointer-events-none absolute inset-x-0 bottom-12 mx-auto flex max-w-4xl flex-col items-center px-5 text-center opacity-0 sm:bottom-16 sm:px-6 lg:bottom-20"
        >
          <h2 className="font-display text-[clamp(1.75rem,6.5vw,4rem)] leading-[1.04] font-bold tracking-[-0.035em] text-cream drop-shadow-md">
            Every stitch with a purpose.
          </h2>
        </div>

        {/* Beat 5: 90-100% */}
        <div
          ref={beat5Ref}
          className="pointer-events-none absolute inset-x-0 bottom-10 mx-auto flex max-w-4xl flex-col items-center px-5 text-center opacity-0 sm:bottom-16 sm:px-6 lg:bottom-20"
        >
          <h2 className="font-display text-[clamp(1.75rem,6.5vw,4rem)] leading-[1.04] font-bold tracking-[-0.035em] text-cream drop-shadow-md">
            Assembled for you.
          </h2>
          <div className="mt-5 sm:mt-6">
            <ButtonLink href="/shop" variant="primary" size="lg">
              <span>Shop Now</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-cream/15"
        >
          <div ref={progressBarRef} className="h-full w-full origin-left scale-x-0 bg-accent" />
        </div>

        <div
          role="status"
          aria-live="polite"
          aria-hidden={isLoaded}
          className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-black transition-opacity duration-500 ${
            isLoaded ? "opacity-0" : "opacity-100"
          }`}
        >
          <p className="text-xs font-semibold tracking-[0.25em] text-sand uppercase">
            Loading {loadPercent}%
          </p>
          <div className="mt-3 h-[2px] w-44 overflow-hidden rounded-full bg-cream/15">
            <div
              className="h-full bg-accent transition-[width] duration-150 ease-out"
              style={{ width: `${loadPercent}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
