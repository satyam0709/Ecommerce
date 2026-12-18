"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { OUTFIT_TABS } from "@/data/outfits";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const DESKTOP_MEDIA = "(min-width: 1024px)";

export function OutfitShowcase() {
  const reducedMotion = usePrefersReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);
  const [activeTabId, setActiveTabId] = useState(OUTFIT_TABS[0].id);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showingBase, setShowingBase] = useState(false);

  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const scrollTriggerRef = useRef(null);
  const wearLayerRefs = useRef([]);
  const flyingLayerRefs = useRef([]);
  const leftSideRef = useRef(null);
  const rightSideRef = useRef(null);
  const swipeStartX = useRef(null);
  const isHoveredOrFocused = useRef(false);

  const currentTab = OUTFIT_TABS.find((tab) => tab.id === activeTabId) || OUTFIT_TABS[0];
  const outfits = currentTab.outfits;
  const currentOutfit = outfits[activeIndex] || outfits[0];

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_MEDIA);
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  // Preload current and next outfit wear + garment cut-out images
  useEffect(() => {
    const targets = [
      currentTab.base,
      currentOutfit?.wearSrc,
      currentOutfit?.frontSrc,
      outfits[(activeIndex + 1) % outfits.length]?.wearSrc,
      outfits[(activeIndex + 1) % outfits.length]?.frontSrc,
    ].filter(Boolean);

    targets.forEach((src) => {
      const img = new window.Image();
      img.decoding = "async";
      img.src = src;
    });
  }, [activeIndex, currentOutfit, currentTab.base, outfits]);

  // Desktop GSAP ScrollTrigger choreography (~80vh per outfit + snap + reverse)
  useEffect(() => {
    if (!isDesktop || reducedMotion) {
      scrollTriggerRef.current = null;
      return undefined;
    }

    const section = sectionRef.current;
    if (!section) return undefined;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const count = outfits.length;
      const maxIdx = Math.max(1, count - 1);

      const wearEls = wearLayerRefs.current.slice(0, count);
      const flyEls = flyingLayerRefs.current.slice(0, count);

      wearEls.forEach((el, idx) => {
        if (el) gsap.set(el, { opacity: idx === 0 ? 1 : 0 });
      });

      flyEls.forEach((el) => {
        if (el) gsap.set(el, { opacity: 0, x: 0, y: 0, scale: 0.9 });
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top 72px",
          end: "bottom bottom",
          scrub: 0.5,
          snap: {
            snapTo: 1 / maxIdx,
            duration: { min: 0.2, max: 0.45 },
            ease: "power2.out",
          },
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const idx = Math.min(count - 1, Math.round(self.progress * maxIdx));
            setActiveIndex((prev) => (prev === idx ? prev : idx));
          },
        },
      });

      scrollTriggerRef.current = tl.scrollTrigger;

      // Very faded side garments drifting slowly
      if (leftSideRef.current) {
        tl.fromTo(
          leftSideRef.current,
          { y: 40, x: -16 },
          { y: -48, x: 14, ease: "none", duration: 1 },
          0,
        );
      }
      if (rightSideRef.current) {
        tl.fromTo(
          rightSideRef.current,
          { y: -40, x: 16 },
          { y: 48, x: -14, ease: "none", duration: 1 },
          0,
        );
      }

      // Per-step fly-in & wear crossfade across normalized 0..1 timeline
      const stepSpan = 1 / maxIdx;
      outfits.forEach((outfit, idx) => {
        if (idx === 0) return;
        const startAt = (idx - 1) * stepSpan;
        const flyEl = flyEls[idx];
        const prevWear = wearEls[idx - 1];
        const nextWear = wearEls[idx];
        const startX = outfit.fromSide === "left" ? -360 : 360;
        const midX = outfit.fromSide === "left" ? -140 : 140;

        if (flyEl) {
          tl.fromTo(
            flyEl,
            { x: startX, y: -90, scale: 0.92, opacity: 0 },
            {
              keyframes: [
                {
                  x: midX,
                  y: -125,
                  scale: 0.68,
                  opacity: 0.95,
                  duration: stepSpan * 0.4,
                  ease: "power2.out",
                },
                {
                  x: outfit.landing.x,
                  y: outfit.landing.y,
                  scale: outfit.landing.scale,
                  opacity: 0,
                  duration: stepSpan * 0.45,
                  ease: "power2.inOut",
                },
              ],
            },
            startAt,
          );
        }

        if (prevWear) {
          tl.to(
            prevWear,
            { opacity: 0, duration: stepSpan * 0.35, ease: "power1.inOut" },
            startAt + stepSpan * 0.48,
          );
        }

        if (nextWear) {
          tl.to(
            nextWear,
            { opacity: 1, duration: stepSpan * 0.35, ease: "power1.inOut" },
            startAt + stepSpan * 0.48,
          );
        }
      });
    }, sectionRef);

    return () => {
      scrollTriggerRef.current = null;
      ctx.revert();
    };
  }, [activeTabId, isDesktop, outfits, reducedMotion]);

  const jumpToOutfit = useCallback(
    (index) => {
      const clamped = Math.max(0, Math.min(outfits.length - 1, index));
      setActiveIndex(clamped);

      if (isDesktop && !reducedMotion && scrollTriggerRef.current) {
        const st = scrollTriggerRef.current;
        const ratio = clamped / Math.max(1, outfits.length - 1);
        const targetY = st.start + ratio * (st.end - st.start);
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
    },
    [isDesktop, outfits.length, reducedMotion],
  );

  const handleTabChange = (tabId) => {
    if (tabId === activeTabId) return;
    setShowingBase(true);
    setActiveTabId(tabId);
    setActiveIndex(0);

    if (isDesktop && !reducedMotion && sectionRef.current) {
      const top = sectionRef.current.getBoundingClientRect().top + window.scrollY - 72;
      if (window.scrollY > top) {
        window.scrollTo({ top, behavior: "auto" });
      }
    }

    window.setTimeout(() => {
      setShowingBase(false);
      ScrollTrigger.refresh();
    }, 260);
  };

  // Keyboard Left/Right/Up/Down navigation
  useEffect(() => {
    const handleKey = (event) => {
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (
        event.key !== "ArrowLeft" &&
        event.key !== "ArrowRight" &&
        event.key !== "ArrowUp" &&
        event.key !== "ArrowDown"
      ) {
        return;
      }

      const section = sectionRef.current;
      let activeInViewport = false;
      if (section) {
        const rect = section.getBoundingClientRect();
        const mid = window.innerHeight * 0.5;
        activeInViewport = rect.top <= mid && rect.bottom >= mid;
      }
      if (!isHoveredOrFocused.current && !activeInViewport) return;

      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        if (activeIndex < outfits.length - 1) {
          event.preventDefault();
          jumpToOutfit(activeIndex + 1);
        }
      } else if (activeIndex > 0) {
        event.preventDefault();
        jumpToOutfit(activeIndex - 1);
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeIndex, jumpToOutfit, outfits.length]);

  const handlePointerDown = (event) => {
    swipeStartX.current = event.clientX;
  };

  const handlePointerUp = (event) => {
    if (swipeStartX.current === null) return;
    const dx = event.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) >= 40) {
      jumpToOutfit(dx < 0 ? activeIndex + 1 : activeIndex - 1);
    }
  };

  const renderTabs = () => (
    <div
      role="tablist"
      aria-label="Collection categories"
      className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#E8A89B]/70 bg-[#FFF3EA] p-1 shadow-2xs"
    >
      {OUTFIT_TABS.map((tab) => {
        const selected = tab.id === activeTabId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => handleTabChange(tab.id)}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-label-sm font-semibold transition-all duration-200 ${
              selected
                ? "bg-[#B91C1C] text-white shadow-xs"
                : "text-[#5F514B] hover:bg-white hover:text-[#B91C1C]"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  // Mobile, Tablet (<1024px), or Reduced Motion layout
  if (!isDesktop || reducedMotion) {
    return (
      <section
        key="mobile-outfit-showcase"
        ref={sectionRef}
        aria-label="One model outfit showcase"
        onMouseEnter={() => {
          isHoveredOrFocused.current = true;
        }}
        onMouseLeave={() => {
          isHoveredOrFocused.current = false;
        }}
        className="relative w-full border-b border-[#E8A89B]/50 bg-[#FFF8F2] py-8 text-ink sm:py-14"
      >
        <div className="relative mx-auto flex max-w-5xl flex-col gap-5 overflow-hidden rounded-[40px] border border-[#E8A89B] bg-[#FFF8F2] p-4 shadow-[0_22px_54px_-28px_rgba(115,34,24,0.22)] sm:gap-6 sm:p-7">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-12 size-44 rounded-full bg-[#B91C1C]/10 blur-2xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-12 size-44 rounded-full bg-[#B91C1C]/10 blur-2xl"
          />
          <div className="relative z-10 space-y-3 sm:space-y-4">
            {renderTabs()}
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-4xl">
              One model, {outfits.length} pieces.
            </h2>
          </div>

          {/* Responsive swipeable model frame */}
          <div
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            className="relative z-10 h-[46svh] max-h-[460px] min-h-[260px] w-full touch-pan-y select-none overflow-hidden rounded-[28px] bg-[#FFF3EA] sm:h-[58svh] sm:max-h-none"
          >
            <Image
              src={currentTab.base}
              alt={`${currentTab.label} base model`}
              fill
              sizes="(min-width: 768px) 640px, 100vw"
              className={`object-contain object-center transition-opacity duration-200 ${
                showingBase ? "opacity-100" : "opacity-0"
              }`}
            />
            <Image
              src={currentOutfit.wearSrc}
              alt={`${currentOutfit.name} worn by model`}
              fill
              sizes="(min-width: 768px) 640px, 100vw"
              className={`object-contain object-center transition-opacity duration-300 ${
                showingBase ? "opacity-0" : "opacity-100"
              }`}
            />
          </div>

          {/* Horizontal chip row */}
          <div
            aria-label="Outfit selector"
            className="relative z-10 flex gap-2 overflow-x-auto pb-1"
          >
            {outfits.map((outfit, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={outfit.id}
                  type="button"
                  onClick={() => jumpToOutfit(idx)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-label-sm font-medium transition-colors ${
                    selected
                      ? "bg-[#B91C1C] text-white"
                      : "border border-[#E8A89B]/60 bg-[#FFF3EA] text-ink hover:border-[#B91C1C]"
                  }`}
                >
                  <span className="tabular-nums opacity-75">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span>{outfit.name}</span>
                </button>
              );
            })}
          </div>

          {/* Details & CTA below */}
          <div className="relative z-10 flex flex-col items-start justify-between gap-4 border-t border-[#E8A89B]/60 pt-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-h3 font-bold text-ink">{currentOutfit.name}</h3>
              <p className="mt-0.5 text-label-lg font-bold text-[#B91C1C]">{currentOutfit.price}</p>
            </div>
            <ButtonLink
              href={currentOutfit.href}
              variant="primary"
              size="md"
              className="bg-[#B91C1C] text-white shadow-md hover:bg-[#991B1B]"
            >
              <span>View piece</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </div>
        </div>
      </section>
    );
  }

  // Desktop (>=1024px) Pinned ScrollTrigger layout
  const sideLeftOutfit = outfits[(activeIndex + 1) % outfits.length];
  const sideRightOutfit = outfits[(activeIndex + 2) % outfits.length];

  return (
    <section
      key="desktop-outfit-showcase"
      ref={sectionRef}
      aria-label="One model outfit showcase"
      onMouseEnter={() => {
        isHoveredOrFocused.current = true;
      }}
      onMouseLeave={() => {
        isHoveredOrFocused.current = false;
      }}
      style={{ height: `${(outfits.length + 1) * 80}vh` }}
      className="relative w-full border-b border-line bg-page text-ink"
    >
      <div
        ref={stageRef}
        className="sticky top-[72px] h-[calc(100svh-72px)] w-full overflow-hidden bg-page"
      >
        {/* Two large very faded side garments drifting slowly (transform only) */}
        <div
          ref={leftSideRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -left-16 hidden h-[52svh] w-[26vw] -translate-y-1/2 opacity-[0.08] lg:block"
        >
          <Image
            src={sideLeftOutfit.frontSrc}
            alt=""
            fill
            sizes="26vw"
            className="object-contain"
          />
        </div>
        <div
          ref={rightSideRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -right-16 hidden h-[52svh] w-[26vw] -translate-y-1/2 opacity-[0.08] lg:block"
        >
          <Image
            src={sideRightOutfit.frontSrc}
            alt=""
            fill
            sizes="26vw"
            className="object-contain"
          />
        </div>

        <div
          style={{ gridTemplateColumns: "0.95fr 1.05fr" }}
          className="relative z-10 mx-auto grid h-full max-w-7xl items-center gap-8 px-8 py-5"
        >
          {/* Left column: Refined Atelier Sidebar Panel */}
          <div className="relative isolate flex h-full max-h-[calc(100svh-96px)] flex-col justify-between overflow-hidden rounded-[40px] border border-[#B91C1C]/35 bg-[#FFF8F2] p-5 shadow-[0_24px_60px_-28px_rgba(185,28,28,0.18)] xl:p-6">
            {/* Top-right layered red corner swoosh */}
            <svg
              aria-hidden="true"
              viewBox="0 0 220 180"
              className="pointer-events-none absolute -top-2 -right-2 z-0 h-32 w-40"
            >
              <path
                d="M65,0 C95,55 155,85 220,95 L220,0 Z"
                fill="#B91C1C"
                fillOpacity="0.14"
              />
              <path
                d="M115,0 C135,45 175,75 220,82 L220,0 Z"
                fill="#B91C1C"
                fillOpacity="0.22"
              />
              <path
                d="M165,0 C178,28 198,48 220,54 L220,0 Z"
                fill="#B91C1C"
                fillOpacity="0.88"
              />
            </svg>
            {/* Bottom-left layered red corner swoosh */}
            <svg
              aria-hidden="true"
              viewBox="0 0 200 160"
              className="pointer-events-none absolute -bottom-2 -left-2 z-0 h-28 w-36"
            >
              <path
                d="M0,45 C48,68 82,112 105,160 L0,160 Z"
                fill="#B91C1C"
                fillOpacity="0.15"
              />
              <path
                d="M0,78 C36,96 62,126 78,160 L0,160 Z"
                fill="#B91C1C"
                fillOpacity="0.88"
              />
            </svg>

            {/* Top header & segmented category tabs */}
            <div className="relative z-10 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] text-[#B91C1C] uppercase">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-[#B91C1C]" />
                  Modular Wardrobe
                </p>
                <span className="rounded-full border border-[#B91C1C]/20 bg-white/95 px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-[#231f1c] shadow-2xs tabular-nums">
                  {String(activeIndex + 1).padStart(2, "0")}{" "}
                  <span className="font-normal text-[#766861]">
                    / {String(outfits.length).padStart(2, "0")}
                  </span>
                </span>
              </div>

              <h2 className="font-display text-2xl leading-tight font-bold tracking-tight text-ink xl:text-[2rem]">
                One model, {outfits.length} pieces.
              </h2>

              <div className="pt-0.5">{renderTabs()}</div>
            </div>

            {/* Interactive garment selector list with circular cutout thumbnails & prices */}
            <div className="relative z-10 my-2 min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="mb-1.5 flex items-center justify-between px-1">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.18em] text-[#665751] uppercase">
                  <span>Scroll or select a piece</span>
                  <span
                    aria-hidden="true"
                    className="inline-flex size-3.5 items-center justify-center rounded-full border border-[#D4C5BD] text-[8px] font-bold text-[#8A7C75]"
                  >
                    i
                  </span>
                </p>
                <span className="text-[10px] font-medium text-[#766861]">Click to preview</span>
              </div>

              <ol className="space-y-1.5">
                {outfits.map((outfit, idx) => {
                  const selected = idx === activeIndex;
                  return (
                    <li key={outfit.id}>
                      <button
                        type="button"
                        onClick={() => jumpToOutfit(idx)}
                        className={`group relative flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border px-3 py-1.5 text-left transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          selected
                            ? "border-[#B91C1C]/45 bg-[#FDF1EF] shadow-xs"
                            : "border-transparent bg-[#FAF2EA]/90 hover:border-[#B91C1C]/25 hover:bg-white"
                        }`}
                      >
                        {selected ? (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-[#B91C1C]"
                          />
                        ) : null}

                        <span
                          className={`w-5 shrink-0 text-[11px] font-bold tabular-nums transition-colors ${
                            selected ? "text-[#B91C1C]" : "text-[#766861] group-hover:text-ink"
                          }`}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>

                        <span
                          className={`relative size-9 shrink-0 overflow-hidden rounded-full bg-white ring-1 transition-transform duration-300 ${
                            selected
                              ? "scale-105 ring-[#B91C1C]/25 shadow-2xs"
                              : "ring-black/5 group-hover:scale-105"
                          }`}
                        >
                          <Image
                            src={outfit.frontSrc}
                            alt=""
                            fill
                            sizes="36px"
                            className="object-contain p-1"
                          />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span
                            className={`block truncate font-display text-sm tracking-tight transition-colors xl:text-[15px] ${
                              selected
                                ? "font-bold text-ink"
                                : "font-medium text-ink/85 group-hover:text-ink"
                            }`}
                          >
                            {outfit.name}
                          </span>
                        </span>

                        <span className="shrink-0 text-xs font-bold text-[#B91C1C] tabular-nums">
                          {outfit.price}
                        </span>

                        <ArrowRight
                          aria-hidden="true"
                          className={`size-3.5 shrink-0 text-[#B91C1C] transition-all duration-200 ${
                            selected
                              ? "translate-x-0 opacity-100"
                              : "-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-70"
                          }`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Active Piece Highlight Footer Dock */}
            <div className="relative z-10 border-t border-[#E8A89B]/50 pt-3">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeTabId}-${currentOutfit.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center justify-between gap-4 pl-2"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold tracking-[0.18em] text-[#665751] uppercase">
                      Active Piece · {currentTab.label}
                    </p>
                    <h3 className="mt-0.5 truncate font-display text-lg font-bold tracking-tight text-ink xl:text-xl">
                      {currentOutfit.name}
                    </h3>
                    <p className="text-sm font-bold text-[#B91C1C] tabular-nums">
                      {currentOutfit.price}
                    </p>
                  </div>
                  <ButtonLink
                    href={currentOutfit.href}
                    variant="primary"
                    size="md"
                    className="shrink-0 rounded-full bg-[#B91C1C] px-6 text-white shadow-md hover:bg-[#991B1B]"
                  >
                    <span>View piece</span>
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </ButtonLink>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Right-Center: Shifted right + scaled larger full-body uncropped model */}
          <div
            style={{ height: "96svh", maxWidth: "920px" }}
            className="relative mx-auto w-full translate-x-6 scale-[1.12] origin-bottom xl:translate-x-10"
          >
            <Image
              src={currentTab.base}
              alt={`${currentTab.label} base model`}
              fill
              sizes="(min-width: 1280px) 920px, 65vw"
              priority
              className={`object-contain object-bottom transition-opacity duration-200 ${
                showingBase ? "opacity-100" : "opacity-0"
              }`}
            />

            {outfits.map((outfit, idx) => (
              <div
                key={outfit.id}
                ref={(el) => {
                  wearLayerRefs.current[idx] = el;
                }}
                style={{ opacity: idx === 0 ? 1 : 0 }}
                className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
                  showingBase ? "!opacity-0" : ""
                }`}
              >
                <Image
                  src={outfit.wearSrc}
                  alt={`${outfit.name} worn by model`}
                  fill
                  sizes="(min-width: 1280px) 920px, 65vw"
                  className="object-contain object-bottom"
                />
              </div>
            ))}

            {outfits.map((outfit, idx) => (
              <div
                key={`${outfit.id}-fly`}
                ref={(el) => {
                  flyingLayerRefs.current[idx] = el;
                }}
                aria-hidden="true"
                style={{ opacity: 0 }}
                className="pointer-events-none absolute inset-0 z-20 will-change-transform"
              >
                <Image
                  src={outfit.frontSrc}
                  alt=""
                  fill
                  sizes="460px"
                  className="object-contain object-center"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
