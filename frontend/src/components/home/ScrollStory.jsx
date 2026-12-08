"use client";
import { useCallback, useEffect, useRef } from "react";
import { CursorHeadCharacter } from "@/components/home/CursorHeadCharacter";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => {
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function ScrollStory({
  hero,
  introVideo,
  introPoster,
  introOverlay,
  renderScene,
  characters,
  anchorSelector = "[data-story-anchor]",
  vhPerStep = 90,
}) {
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const heroRef = useRef(null);
  const introRef = useRef(null);
  const introVideoRef = useRef(null);
  const overlayRef = useRef(null);
  const charRefs = useRef([]);
  const vidRefs = useRef([]);
  const scenePointerRef = useRef({ x: 0, y: 0, active: false });
  const steps = 1 + characters.length;
  const charsKey = characters.map((c) => c.id).join("|");

  const handleScenePointerMove = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    scenePointerRef.current = {
      x: clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
      y: clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1),
      active: true,
    };
  }, []);

  const handleScenePointerLeave = useCallback(() => {
    scenePointerRef.current = { x: 0, y: 0, active: false };
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const heroEl = heroRef.current;
    const intro = introRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // start = the small "LIVE" card rect, relative to the stage
    let start = { x: 0, y: 0, w: 280, h: 280, r: 20 };
    let vw = stage.clientWidth;
    let vh = stage.clientHeight;

    const measure = () => {
      vw = stage.clientWidth;
      vh = stage.clientHeight;
      const a = document.querySelector(anchorSelector);
      if (!a) {
        // anchor not rendered yet (API still loading) -> sensible default card
        start = { x: vw * 0.55, y: vh * 0.3, w: vw * 0.18, h: vh * 0.4, r: 20 };
        return;
      }
      const sr = stage.getBoundingClientRect();
      const ar = a.getBoundingClientRect();
      start = { x: ar.left - sr.left, y: ar.top - sr.top, w: ar.width, h: ar.height, r: 20 };
    };

    const activeFlags = characters.map(() => false);

    const render = (p) => {
      const s = p * steps;

      // 1) Intro video: the box itself grows from the LIVE card to full screen.
      //    The video inside is object-fit: cover at the box size, so there is no zoom/crop jump.
      const grow = easeInOut(clamp(s / 0.7));
      const introIn = clamp((s - 0.01) / 0.1);
      const introOut = 1 - clamp((s - 1) / 0.35);
      intro.style.left = lerp(start.x, 0, grow) + "px";
      intro.style.top = lerp(start.y, 0, grow) + "px";
      intro.style.width = lerp(start.w, vw, grow) + "px";
      intro.style.height = lerp(start.h, vh, grow) + "px";
      intro.style.borderRadius = lerp(start.r, 0, grow) + "px";
      intro.style.opacity = String(introIn * introOut);
      intro.style.visibility = s <= 0.01 || s > 1.4 ? "hidden" : "visible";
      if (overlayRef.current) overlayRef.current.style.opacity = String(clamp((grow - 0.55) / 0.45));

      // 2) Hero fades out
      const heroOut = clamp(s / 0.5);
      heroEl.style.opacity = String(1 - heroOut);
      heroEl.style.transform = `scale(${1 - heroOut * 0.04})`;
      heroEl.style.pointerEvents = heroOut > 0.35 ? "none" : "auto";

      // 3) Character scenes
      characters.forEach((_, i) => {
        const el = charRefs.current[i];
        if (!el) return;
        const t2 = s - (i + 1);
        const isLast = i === characters.length - 1;
        const enter = clamp(t2 / 0.45);
        let scale = 0.35 + 0.65 * easeOutBack(enter);
        let opacity = clamp(t2 / 0.25);
        if (!isLast) {
          const out = clamp((t2 - 0.8) / 0.2);
          opacity *= 1 - out;
          scale *= 1 + 0.12 * out;
        }
        el.style.opacity = String(opacity);
        el.style.transform = `translate3d(0,0,0) scale(${scale})`;
        el.style.visibility = opacity <= 1e-3 ? "hidden" : "visible";
        el.style.pointerEvents = opacity > 0.5 ? "auto" : "none";
        el.style.zIndex = String(10 + i);

        const active = t2 >= 0.18 && (isLast ? t2 < 2 : t2 < 0.98);
        if (active !== activeFlags[i]) {
          activeFlags[i] = active;
          el.dataset.active = active ? "1" : "0";
          const v = vidRefs.current[i];
          if (v) {
            if (active) {
              v.currentTime = 0;
              v.play().catch(() => {});
            } else v.pause();
          }
        }
      });
    };

    // Scroll progress is smoothed (critically-damped style) so the story never
    // jumps even if the browser delivers scroll in steps.
    let target = 0;
    let current = 0;
    let raf = 0;

    const readTarget = () => {
      const rect = section.getBoundingClientRect();
      const stickyTop = 72;
      const max = Math.max(1, rect.height - stage.clientHeight);
      target = clamp((stickyTop - rect.top) / max);
      if (target < 0.01) measure(); // keep the start card accurate until scrolling begins
    };

    const frame = () => {
      const ease = reduce ? 1 : 0.2;
      current += (target - current) * ease;
      if (Math.abs(target - current) < 0.0004) current = target;
      render(current);
      raf = current === target ? 0 : requestAnimationFrame(frame);
    };

    const kick = () => {
      readTarget();
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onResize = () => {
      measure();
      kick();
    };

    measure();
    readTarget();
    current = target;
    render(current);

    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", onResize);
    const t = setTimeout(onResize, 400);
    // hero content (API data, fonts, images) can change size after mount
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(heroEl);

    return () => {
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", onResize);
      clearTimeout(t);
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charsKey, steps, anchorSelector]);

  return (
    <section
      ref={sectionRef}
      style={{ position: "relative", height: `calc(${steps * vhPerStep}svh + calc(100svh - 72px))` }}
    >
      <style>{`
        @keyframes ss-wave { 0%,100%{transform:rotate(0)} 20%{transform:rotate(18deg)} 40%{transform:rotate(-12deg)} 60%{transform:rotate(18deg)} 80%{transform:rotate(-8deg)} }
        .ss-bubble{opacity:0;transform:translateY(12px) scale(.8);transition:opacity .35s ease,transform .45s cubic-bezier(.34,1.56,.64,1)}
        [data-active="1"] .ss-bubble{opacity:1;transform:none}
        [data-active="1"] .ss-hand{animation:ss-wave 1.2s ease-in-out infinite;transform-origin:70% 80%}
      `}</style>

      {/* Pinned stage */}
      <div
        ref={stageRef}
        style={{
          position: "sticky",
          top: "72px",
          height: "calc(100svh - 72px)",
          overflow: "hidden",
          background: "var(--bg-page, #f5f2ec)",
        }}
      >
        <div ref={heroRef} style={{ position: "absolute", inset: 0, willChange: "transform, opacity" }}>
          {hero}
        </div>

        {characters.map((c, i) => (
          <div
            key={c.id}
            ref={(el) => {
              charRefs.current[i] = el;
            }}
            onPointerMove={handleScenePointerMove}
            onPointerLeave={handleScenePointerLeave}
            data-active="0"
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              gridTemplateColumns: "100%",
              gridTemplateRows: "100%",
              background: c.bg,
              opacity: 0,
              visibility: "hidden",
              willChange: "transform, opacity",
              transformOrigin: "50% 55%",
            }}
          >
            {renderScene ? (
              renderScene(c, i)
            ) : (
              <>
            <div style={{ position: "relative", height: "82svh", maxWidth: "92vw", aspectRatio: "3 / 4" }}>
              {c.media.type === "video" ? (
                <video
                  ref={(el) => {
                    vidRefs.current[i] = el;
                  }}
                  src={c.media.src}
                  poster={c.media.poster}
                  muted
                  playsInline
                  preload="auto"
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              ) : (
                <div className="h-full w-full flex items-end justify-center">
                  <CursorHeadCharacter
                    presetKey={c.id === "kids" ? "child" : c.id}
                    src={c.media.src}
                    alt={c.label}
                    width={480}
                    height={640}
                    pointerRef={scenePointerRef}
                    className="h-full w-auto object-contain select-none"
                  />
                </div>
              )}

              <div
                className="ss-bubble"
                style={{
                  position: "absolute",
                  top: "6%",
                  right: "-6%",
                  background: "#fff",
                  borderRadius: 24,
                  padding: "12px 20px",
                  fontSize: "clamp(20px, 3vw, 34px)",
                  fontWeight: 600,
                  boxShadow: "0 12px 32px rgba(0,0,0,.12)",
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                {c.greeting ?? "Hi!"}{" "}
                <span className="ss-hand" style={{ display: "inline-block" }}>
                  👋
                </span>
              </div>
            </div>

            <div
              style={{
                position: "absolute",
                bottom: "6%",
                left: 0,
                right: 0,
                textAlign: "center",
                fontSize: "clamp(18px, 2.4vw, 28px)",
                fontWeight: 600,
                letterSpacing: ".02em",
              }}
            >
              {c.label}
            </div>
              </>
            )}
          </div>
        ))}

        {/* Full-screen video revealed through a growing clip-path window */}
        <div
          ref={introRef}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: "100%",
            height: "100%",
            visibility: "hidden", // shown by the first render()
            overflow: "hidden",
            zIndex: 5,
            pointerEvents: "none",
            willChange: "left, top, width, height, opacity",
            background: "#000",
          }}
        >
          <video
            ref={introVideoRef}
            src={introVideo}
            poster={introPoster}
            autoPlay
            muted
            loop
            playsInline
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
          {introOverlay ? (
            <div ref={overlayRef} style={{ position: "absolute", inset: 0, opacity: 0 }}>
              {introOverlay}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export { ScrollStory as default };