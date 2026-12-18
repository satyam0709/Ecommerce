"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const FRAME_COUNT = 192;
const KEY_WIDTH = 512;
const KEY_HEIGHT = 288;

const getFrameSrc = (index) =>
  `/multi_frame_char/ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;

/**
 * Removes 100% of the studio grey/white backdrop (including dark edge vignettes and the
 * bottom-right corner watermark) via a fast 2D flood-fill + 3x3 soft edge feather, while
 * preserving internal white tees, cream hoodies, and shoes inside the character silhouette.
 */
function buildTransparentFrameCanvas(img) {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  if (!srcW || !srcH || typeof document === "undefined") return img;

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = KEY_WIDTH;
  maskCanvas.height = KEY_HEIGHT;
  const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
  if (!maskCtx) return img;

  maskCtx.drawImage(img, 0, 0, KEY_WIDTH, KEY_HEIGHT);
  const maskImgData = maskCtx.getImageData(0, 0, KEY_WIDTH, KEY_HEIGHT);
  const px = maskImgData.data;
  const total = KEY_WIDTH * KEY_HEIGHT;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const seed = (x, y) => {
    const idx = y * KEY_WIDTH + x;
    if (isBg[idx]) return;
    const p = idx * 4;
    const r = px[p];
    const g = px[p + 1];
    const b = px[p + 2];
    const lum = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (lum > 175 && sat < 14) {
      isBg[idx] = 1;
      queue[tail] = idx;
      tail += 1;
    }
  };

  for (let x = 0; x < KEY_WIDTH; x += 1) {
    if (x < KEY_WIDTH * 0.34 || x > KEY_WIDTH * 0.66) {
      seed(x, 0);
      seed(x, KEY_HEIGHT - 1);
    }
  }
  for (let y = 0; y < KEY_HEIGHT; y += 1) {
    seed(0, y);
    seed(KEY_WIDTH - 1, y);
  }

  while (head < tail) {
    const curr = queue[head];
    head += 1;
    const cx = curr % KEY_WIDTH;
    const cy = (curr / KEY_WIDTH) | 0;
    const cp = curr * 4;
    const cr = px[cp];
    const cg = px[cp + 1];
    const cb = px[cp + 2];

    for (let dir = 0; dir < 4; dir += 1) {
      const nx = dir === 0 ? cx + 1 : dir === 1 ? cx - 1 : cx;
      const ny = dir === 2 ? cy + 1 : dir === 3 ? cy - 1 : cy;
      if (nx < 0 || nx >= KEY_WIDTH || ny < 0 || ny >= KEY_HEIGHT) continue;
      const nIdx = ny * KEY_WIDTH + nx;
      if (isBg[nIdx]) continue;

      const np = nIdx * 4;
      const nr = px[np];
      const ng = px[np + 1];
      const nb = px[np + 2];
      const lum = (nr + ng + nb) / 3;
      const sat = Math.max(nr, ng, nb) - Math.min(nr, ng, nb);
      const diff = Math.abs(nr - cr) + Math.abs(ng - cg) + Math.abs(nb - cb);
      // Protect white sneakers at the bottom floor while eating the entire studio backdrop
      const inShoeZone = ny > KEY_HEIGHT * 0.87 && nx > KEY_WIDTH * 0.32 && nx < KEY_WIDTH * 0.66;
      const maxDiff = inShoeZone ? 5 : 9;

      if (lum > 180 && sat < 11 && diff <= maxDiff) {
        isBg[nIdx] = 1;
        queue[tail] = nIdx;
        tail += 1;
      }
    }
  }

  // Also clear the faint 4-point star watermark in the bottom-right studio corner
  const wmStartX = Math.floor(KEY_WIDTH * 0.86);
  const wmStartY = Math.floor(KEY_HEIGHT * 0.78);
  for (let y = wmStartY; y < KEY_HEIGHT; y += 1) {
    for (let x = wmStartX; x < KEY_WIDTH; x += 1) {
      const idx = y * KEY_WIDTH + x;
      const p = idx * 4;
      const sat = Math.max(px[p], px[p + 1], px[p + 2]) - Math.min(px[p], px[p + 1], px[p + 2]);
      if (sat < 14 && (px[p] + px[p + 1] + px[p + 2]) / 3 > 180) {
        isBg[idx] = 1;
      }
    }
  }

  // Write smooth 3x3 feathered alpha mask onto maskCanvas
  for (let y = 0; y < KEY_HEIGHT; y += 1) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(KEY_HEIGHT - 1, y + 1);
    for (let x = 0; x < KEY_WIDTH; x += 1) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(KEY_WIDTH - 1, x + 1);
      let fgCount = 0;
      let count = 0;
      for (let sy = y0; sy <= y1; sy += 1) {
        const rowOff = sy * KEY_WIDTH;
        for (let sx = x0; sx <= x1; sx += 1) {
          count += 1;
          if (!isBg[rowOff + sx]) fgCount += 1;
        }
      }
      const p = (y * KEY_WIDTH + x) * 4;
      const alpha = isBg[y * KEY_WIDTH + x]
        ? fgCount >= 5
          ? Math.round((fgCount / count) * 150)
          : 0
        : Math.round((fgCount / count) * 255);
      px[p] = 255;
      px[p + 1] = 255;
      px[p + 2] = 255;
      px[p + 3] = alpha;
    }
  }
  maskCtx.putImageData(maskImgData, 0, 0);

  // Composite full-resolution sharp character against the feathered alpha mask
  const outCanvas = document.createElement("canvas");
  outCanvas.width = srcW;
  outCanvas.height = srcH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) return img;

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(img, 0, 0, srcW, srcH);
  outCtx.globalCompositeOperation = "destination-in";
  outCtx.drawImage(maskCanvas, 0, 0, srcW, srcH);
  outCtx.globalCompositeOperation = "source-over";

  return outCanvas;
}

const CHAPTERS = [
  { id: "drape", label: "Drape", value: "Structured yet fluid" },
  { id: "weave", label: "Weave", value: "Breathable cotton twill" },
  { id: "silhouette", label: "Silhouette", value: "Relaxed all-day fit" },
];

/** Editorial copy layer. `chapter` = active spec (-1 shows all equally, for reduced motion). */
function SequenceCopy({ chapter }) {
  return (
    <>
      {/* Desktop: headline left, spec index right */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 mx-auto hidden max-w-7xl items-center justify-between px-8 lg:flex"
      >
        <div className="max-w-[360px]">
          <p className="text-label-sm font-semibold tracking-[0.22em] text-accent uppercase">
            Motion Study
          </p>
          <h2 className="mt-5 font-display text-5xl leading-[0.92] font-bold tracking-[-0.04em] text-ink xl:text-[4.5rem]">
            Tailored
            <br />
            to move.
          </h2>
          <p className="mt-6 max-w-[270px] text-body-sm text-muted">
            Lightweight layers cut for effortless stride and natural drape.
          </p>
        </div>

        <ol className="relative w-[290px] pr-7 text-right">
          <span aria-hidden="true" className="absolute inset-y-0 right-0 w-px bg-charcoal/15" />
          {chapter >= 0 && (
            <span
              aria-hidden="true"
              style={{ transform: `translateY(${chapter * 100}%)` }}
              className="absolute top-0 right-0 h-1/3 w-[3px] -translate-x-px bg-accent transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          )}
          {CHAPTERS.map((item, idx) => {
            const active = chapter < 0 || idx === chapter;
            return (
              <li
                key={item.id}
                className={`flex h-28 flex-col justify-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active ? "translate-x-0 opacity-100" : "translate-x-2 opacity-30"
                }`}
              >
                <p className="text-[11px] font-semibold tracking-[0.2em] text-muted uppercase">
                  {item.label}
                </p>
                <p className="mt-1.5 font-display text-2xl leading-tight font-bold tracking-tight text-ink">
                  {item.value}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Mobile / tablet: compact caption */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-5 top-4 z-10 sm:top-5 lg:hidden"
      >
        <p className="text-[10px] font-semibold tracking-[0.22em] text-accent uppercase sm:text-[11px]">
          Motion Study
        </p>
        <h2 className="mt-1 font-display text-3xl leading-[0.95] font-bold tracking-[-0.03em] text-ink sm:text-4xl">
          Tailored to move.
        </h2>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="rounded-full bg-accent/12 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.18em] text-accent uppercase">
            {CHAPTERS[Math.max(chapter, 0)].label}
          </span>
          <span className="text-xs font-medium text-ink sm:text-sm">
            {CHAPTERS[Math.max(chapter, 0)].value}
          </span>
        </div>
      </div>
    </>
  );
}

/** Large outlined word sitting behind the model's legs (transparent canvas lets it show through). */
function BackdropWord({ wordRef }) {
  return (
    <div
      ref={wordRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-[5%] z-0 flex justify-center select-none sm:bottom-[3%]"
    >
      <span
        style={{ color: "transparent", WebkitTextStroke: "1.5px rgba(34, 30, 28, 0.14)" }}
        className="font-display text-[17.5vw] leading-[0.8] font-bold tracking-[-0.05em] whitespace-nowrap sm:text-[16vw]"
      >
        COUTURE
      </span>
    </div>
  );
}

export function CharacterScrollSequence() {
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const ctaRef = useRef(null);
  const progressBarRef = useRef(null);
  const wordRef = useRef(null);
  const counterRef = useRef(null);
  const chapterRef = useRef(0);
  const [chapter, setChapter] = useState(0);

  const keyedFramesRef = useRef(new Array(FRAME_COUNT));
  const imagesRef = useRef(new Array(FRAME_COUNT));
  const currentFrameRef = useRef(0);
  const canvasMetricsRef = useRef({ width: 0, height: 0, dpr: 1 });

  const [loadedCount, setLoadedCount] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  const getProcessedFrame = useCallback((idx) => {
    const cached = keyedFramesRef.current[idx];
    if (cached) return cached;
    const raw = imagesRef.current[idx];
    if (raw && raw.complete && raw.naturalWidth > 0) {
      const processed = buildTransparentFrameCanvas(raw);
      keyedFramesRef.current[idx] = processed;
      return processed;
    }
    return null;
  }, []);

  const getDrawableFrame = useCallback(
    (targetIndex) => {
      const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, targetIndex));
      const exact = getProcessedFrame(clamped);
      if (exact) {
        return exact;
      }

      for (let offset = 1; offset < FRAME_COUNT; offset += 1) {
        const prev = clamped - offset;
        if (prev >= 0) {
          const candidate = getProcessedFrame(prev);
          if (candidate) return candidate;
        }
        const next = clamped + offset;
        if (next < FRAME_COUNT) {
          const candidate = getProcessedFrame(next);
          if (candidate) return candidate;
        }
      }

      return null;
    },
    [getProcessedFrame],
  );

  const drawContainImage = useCallback((ctx, source, width, height, alpha = 1) => {
    const srcW = source?.naturalWidth || source?.width || 0;
    const srcH = source?.naturalHeight || source?.height || 0;
    if (!source || !srcW || !srcH) return;
    const isPortraitMobile = width < 768 && height > width;
    const baseScale = Math.min(width / srcW, height / srcH);
    // Boost portrait scale on phones because 16:9 frames have wide empty sidebars
    const mobileScale = Math.min(baseScale * 1.65, (height * 0.72) / srcH);
    const scale = isPortraitMobile ? Math.max(baseScale, mobileScale) : baseScale;
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const offsetX = (width - drawW) * 0.5;
    const offsetY = isPortraitMobile ? (height - drawH) * 0.58 : (height - drawH) * 0.5;

    ctx.globalAlpha = alpha;
    ctx.drawImage(source, offsetX, offsetY, drawW, drawH);
  }, []);

  const drawFrame = useCallback(
    (frameFloat) => {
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
      ctx.filter = "none";
      ctx.globalAlpha = 1;
      // Transparent canvas: the frame matte is keyed out by the SVG filter below
      ctx.clearRect(0, 0, width, height);

      const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, frameFloat));
      const baseIdx = Math.floor(clamped);
      const nextIdx = Math.min(FRAME_COUNT - 1, baseIdx + 1);
      const alpha = clamped - baseIdx;

      const baseImg = getDrawableFrame(baseIdx);
      if (baseImg) {
        drawContainImage(ctx, baseImg, width, height, 1);
      }

      if (alpha > 0.01 && nextIdx !== baseIdx) {
        const nextImg = getDrawableFrame(nextIdx);
        if (nextImg && nextImg !== baseImg) {
          drawContainImage(ctx, nextImg, width, height, alpha);
        }
      }

      ctx.globalAlpha = 1;
    },
    [drawContainImage, getDrawableFrame],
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

  // Preload all 192 frames (or frame 0 immediately for reduced motion)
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

        const curr = Math.round(currentFrameRef.current);
        if (isSuccess && (i === curr || (i === 0 && !getDrawableFrame(curr)))) {
          drawFrame(currentFrameRef.current);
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

  // Sharp high-DPI resize observer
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

  // GSAP ScrollTrigger scrub timeline (0 -> 191 across 620vh)
  useEffect(() => {
    if (reducedMotion) return undefined;
    const section = sectionRef.current;
    if (!section) return undefined;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const playhead = { frame: 0 };

      if (ctaRef.current) {
        gsap.set(ctaRef.current, { opacity: 0, y: 18 });
        ctaRef.current.style.pointerEvents = "none";
      }

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top 72px",
          end: "bottom bottom",
          scrub: 0.9,
          invalidateOnRefresh: true,
        },
        onUpdate: () => {
          const p = tl.progress();
          if (ctaRef.current) {
            ctaRef.current.style.pointerEvents = p >= 0.88 ? "auto" : "none";
          }
          const next = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
          if (next !== chapterRef.current) {
            chapterRef.current = next;
            setChapter(next);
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
            if (Math.abs(playhead.frame - currentFrameRef.current) > 0.002) {
              currentFrameRef.current = playhead.frame;
              drawFrame(playhead.frame);
              if (counterRef.current) {
                counterRef.current.textContent = String(Math.round(playhead.frame) + 1).padStart(3, "0");
              }
            }
          },
        },
        0,
      );

      if (wordRef.current) {
        tl.fromTo(wordRef.current, { xPercent: 8 }, { xPercent: -8, ease: "none", duration: 1 }, 0);
      }

      if (progressBarRef.current) {
        tl.fromTo(
          progressBarRef.current,
          { scaleX: 0 },
          { scaleX: 1, ease: "none", duration: 1 },
          0,
        );
      }

      if (ctaRef.current) {
        tl.to(ctaRef.current, { opacity: 1, y: 0, duration: 0.08, ease: "power2.out" }, 0.88);
      }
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
        aria-label="Character scroll transition"
        className="relative w-full bg-page text-ink"
      >
        <div
          ref={stageRef}
          className="relative h-[calc(100svh-72px)] min-h-[480px] w-full overflow-hidden bg-page"
        >
          <BackdropWord />
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="relative z-[1] block size-full"
          />

          <SequenceCopy chapter={-1} />

          <div className="pointer-events-auto absolute inset-x-0 bottom-8 flex justify-center px-6">
            <ButtonLink href="/shop" variant="primary" size="lg">
              <span>Explore Collection</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Character scroll transition"
      className="relative h-[460vh] w-full bg-page text-ink"
    >
      <div
        ref={stageRef}
        className="sticky top-[72px] z-0 h-[calc(100svh-72px)] w-full overflow-hidden bg-page"
      >
        <BackdropWord wordRef={wordRef} />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="relative z-[1] block size-full"
        />

        <SequenceCopy chapter={chapter} />

        {/* Subtle Explore Collection CTA appearing near end of sequence */}
        <div
          ref={ctaRef}
          className="pointer-events-none absolute inset-x-0 bottom-10 flex justify-center px-6 opacity-0"
        >
          <ButtonLink href="/shop" variant="primary" size="lg">
            <span>Explore Collection</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </ButtonLink>
        </div>

        {/* Frame counter */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 bottom-5 z-20 hidden font-display text-xs font-bold tracking-[0.18em] text-ink tabular-nums sm:block"
        >
          <span ref={counterRef}>001</span>
          <span className="text-muted"> / {FRAME_COUNT}</span>
        </div>

        {/* Hairline bottom progress track */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] bg-charcoal/10"
        >
          <span className="absolute inset-y-[-3px] left-[34%] w-px bg-charcoal/25" />
          <span className="absolute inset-y-[-3px] left-[67%] w-px bg-charcoal/25" />
          <div ref={progressBarRef} className="h-full w-full origin-left scale-x-0 bg-accent" />
        </div>

        {/* Minimal percentage loader badge */}
        <div
          role="status"
          aria-live="polite"
          aria-hidden={isLoaded}
          className={`pointer-events-none absolute bottom-5 left-5 z-20 rounded-full border border-charcoal/10 bg-surface/85 px-3.5 py-1.5 backdrop-blur-sm transition-opacity duration-500 ${
            isLoaded ? "opacity-0" : "opacity-100"
          }`}
        >
          <span className="text-[11px] font-semibold tracking-[0.2em] text-charcoal uppercase tabular-nums">
            Loading {loadPercent}%
          </span>
        </div>
      </div>
    </section>
  );
}