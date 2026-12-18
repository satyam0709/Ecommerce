"use client";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { IconButton } from "@/components/ui/IconButton";
import { HERO_GARMENTS } from "@/constants/heroGarments";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
function GarmentHanger() {
  return (
    <svg
      viewBox="0 0 280 64"
      fill="none"
      stroke="var(--palette-charcoal)"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mx-auto h-10 w-auto overflow-visible opacity-90 transition-opacity"
    >
      <path d="M140 22V8c0-5 3.5-8 8-8s8 4 8 9c0 5-3 7-7 9" />
      <path d="M140 22 55 58h170L140 22Z" />
      <line x1="55" y1="58" x2="225" y2="58" strokeWidth="2" opacity="0.6" />
    </svg>
  );
}
export function ProductShowcaseRail({
  title = "Curated Atelier Pieces",
  subtitle = "Interactive Rail Showcase · Explore tailoring, materials & fits",
  items = HERO_GARMENTS,
}) {
  const count = items.length;
  const [displayedIndex, setDisplayedIndex] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const garmentCardsRef = useRef([]);
  const railLineRef = useRef(null);
  const leftIndicatorRef = useRef(null);
  const activeGarmentRef = useRef(null);
  const textContainerRef = useRef(null);
  const badgeRef = useRef(null);
  const titleRef = useRef(null);
  const descRef = useRef(null);
  const specsRef = useRef(null);
  const priceRowRef = useRef(null);
  const tagRef = useRef(null);
  const buttonsRef = useRef(null);
  const counterRef = useRef(null);
  const isTransitioningRef = useRef(false);
  const currentIndexRef = useRef(0);
  const touchStartXRef = useRef(0);
  const setCardRef = (index) => (el) => {
    garmentCardsRef.current[index] = el;
  };
  const applyStackPositions = useCallback(
    (targetIndex, animate = true) => {
      const duration = animate ? (reducedMotion ? 0.35 : 0.88) : 0;
      const ease = "power3.inOut";
      items.forEach((_, i) => {
        const card = garmentCardsRef.current[i];
        if (!card) return;
        const slot = i - targetIndex;
        if (slot < 0) {
          if (animate && !reducedMotion) {
            gsap.to(card, {
              x: -140,
              y: 0,
              rotation: -4,
              scale: 0.96,
              opacity: 0,
              filter: "brightness(0.9)",
              zIndex: 10 + i,
              pointerEvents: "none",
              duration,
              ease,
              overwrite: "auto",
            });
          } else {
            gsap.set(card, {
              x: -140,
              y: 0,
              rotation: -4,
              scale: 0.96,
              opacity: 0,
              zIndex: 10 + i,
              pointerEvents: "none",
            });
          }
        } else if (slot === 0) {
          if (animate && !reducedMotion) {
            gsap.to(card, {
              x: 0,
              y: 0,
              rotation: 0,
              scale: 1,
              opacity: 1,
              filter: "brightness(1)",
              zIndex: 50,
              pointerEvents: "auto",
              duration,
              ease,
              overwrite: "auto",
            });
          } else {
            gsap.set(card, {
              x: 0,
              y: 0,
              rotation: 0,
              scale: 1,
              opacity: 1,
              filter: "brightness(1)",
              zIndex: 50,
              pointerEvents: "auto",
            });
          }
        } else {
          const isNarrow = typeof window !== "undefined" && window.innerWidth < 640;
          const scale = 0.9 - (slot - 1) * 0.04;
          const brightness = 0.92 - (slot - 1) * 0.04;
          const xOffset = slot * (isNarrow ? 18 : 34);
          if (animate && !reducedMotion) {
            gsap.to(card, {
              x: xOffset,
              y: 0,
              rotation: 0,
              scale,
              opacity: 1,
              filter: `brightness(${brightness})`,
              zIndex: 40 - slot,
              pointerEvents: "none",
              duration,
              ease,
              overwrite: "auto",
            });
          } else {
            gsap.set(card, {
              x: xOffset,
              y: 0,
              rotation: 0,
              scale,
              opacity: 1,
              filter: `brightness(${brightness})`,
              zIndex: 40 - slot,
              pointerEvents: "none",
            });
          }
        }
      });
      const stageW =
        typeof window !== "undefined" ? Math.min(window.innerWidth - 48, 520) : 460;
      const stepOffset = stageW < 380 ? 20 : 34;
      const remainingStack = Math.max(0, count - 1 - targetIndex);
      const baseRailW = Math.min(460, Math.max(240, stageW * 0.86));
      const railWidth = Math.min(stageW, baseRailW + remainingStack * stepOffset);
      if (railLineRef.current) {
        if (animate && !reducedMotion) {
          gsap.to(railLineRef.current, {
            width: railWidth,
            duration,
            ease,
            overwrite: "auto",
          });
        } else {
          gsap.set(railLineRef.current, {
            width: railWidth,
          });
        }
      }
      if (leftIndicatorRef.current) {
        const progressY = (targetIndex / Math.max(1, count - 1)) * 100;
        if (animate && !reducedMotion) {
          gsap.to(leftIndicatorRef.current, {
            top: `${progressY}%`,
            duration: 0.6,
            ease: "power2.out",
            overwrite: "auto",
          });
        } else {
          gsap.set(leftIndicatorRef.current, {
            top: `${progressY}%`,
          });
        }
      }
    },
    [count, items, reducedMotion],
  );
  const animateTextTransition = useCallback(
    (nextIndex) => {
      const textElements = [
        badgeRef.current,
        titleRef.current,
        descRef.current,
        specsRef.current,
        priceRowRef.current,
        tagRef.current,
        buttonsRef.current,
      ].filter(Boolean);
      if (reducedMotion) {
        setDisplayedIndex(nextIndex);
        return;
      }
      gsap.to(textElements, {
        opacity: 0,
        y: -12,
        duration: 0.28,
        stagger: 0.02,
        ease: "power2.in",
        onComplete: () => {
          setDisplayedIndex(nextIndex);
          gsap.fromTo(
            textElements,
            { opacity: 0, y: 14 },
            {
              opacity: 1,
              y: 0,
              duration: 0.46,
              stagger: 0.055,
              ease: "power3.out",
            },
          );
          if (counterRef.current) {
            gsap.fromTo(
              counterRef.current,
              { y: 10, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.35, ease: "power2.out" },
            );
          }
        },
      });
    },
    [reducedMotion],
  );
  const goToGarment = useCallback(
    (nextIndex) => {
      if (nextIndex < 0 || nextIndex >= count) return;
      if (nextIndex === currentIndexRef.current) return;
      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      currentIndexRef.current = nextIndex;
      applyStackPositions(nextIndex, true);
      animateTextTransition(nextIndex);
      window.setTimeout(() => {
        isTransitioningRef.current = false;
      }, 880);
    },
    [animateTextTransition, applyStackPositions, count],
  );
  const handlePrev = useCallback(() => {
    if (currentIndexRef.current > 0) {
      goToGarment(currentIndexRef.current - 1);
    }
  }, [goToGarment]);
  const handleNext = useCallback(() => {
    if (currentIndexRef.current < count - 1) {
      goToGarment(currentIndexRef.current + 1);
    }
  }, [count, goToGarment]);
  useEffect(() => {
    applyStackPositions(0, false);
  }, [applyStackPositions]);
  useEffect(() => {
    if (reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.to(".product-rail-sway", {
        rotationZ: 0.7,
        duration: 2.6,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        transformOrigin: "50% 0%",
      });
    });
    return () => ctx.revert();
  }, [reducedMotion, displayedIndex]);
  // Touch swipe support
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? 0;
  };
  const handleTouchEnd = (e) => {
    const endX = e.changedTouches[0]?.clientX ?? 0;
    const diff = touchStartXRef.current - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
  };
  const activeItem = items[displayedIndex] ?? items[0];
  return (
    <section
      className="relative overflow-hidden rounded-2xl border border-line bg-page py-10 shadow-sm sm:py-14"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 70% 60% at 42% 45%, rgba(255, 255, 255, 0.8) 0%, rgba(245, 241, 232, 0.95) 75%)",
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <Container>
        {/* Section Header */}
        <div className="mb-6 flex flex-col justify-between gap-2 border-b border-line pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-label-sm font-bold uppercase tracking-wider text-accent">
              {subtitle}
            </p>
            <h2 className="mt-1 text-h2 font-black tracking-tight text-ink sm:text-3xl">{title}</h2>
          </div>

          <div className="flex items-center gap-3">
            <p
              ref={counterRef}
              className="text-label-md font-semibold tracking-wider tabular-nums text-ink"
            >
              {String(displayedIndex + 1).padStart(2, "0")}{" "}
              <span className="text-subtle font-normal">/ {String(count).padStart(2, "0")}</span>
            </p>

            <div className="flex items-center gap-1.5">
              <IconButton
                aria-label="Previous garment"
                variant="outline"
                size="sm"
                disabled={displayedIndex === 0}
                onClick={handlePrev}
                className="border-line bg-surface hover:border-accent hover:text-accent disabled:opacity-30"
              >
                <ArrowLeft className="size-4" />
              </IconButton>

              <IconButton
                aria-label="Next garment"
                variant="outline"
                size="sm"
                disabled={displayedIndex === count - 1}
                onClick={handleNext}
                className="border-line bg-surface hover:border-accent hover:text-accent disabled:opacity-30"
              >
                <ArrowRight className="size-4" />
              </IconButton>
            </div>
          </div>
        </div>

        {/* Showcase Grid */}
        <div className="relative grid items-center gap-8 lg:grid-cols-[2rem_minmax(0,1.2fr)_minmax(20rem,0.95fr)] lg:gap-10">
          {/* Vertical Progress Line */}
          <div className="hidden flex-col items-center justify-between self-stretch py-6 lg:flex">
            <span className="text-label-sm font-semibold tracking-wider text-charcoal/70">01</span>
            <div className="relative my-3 w-px flex-1 bg-charcoal/20">
              <div
                ref={leftIndicatorRef}
                className="absolute left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-4 ring-page transition-all"
                style={{ top: "0%" }}
              />
            </div>
            <span className="text-label-sm font-semibold tracking-wider text-charcoal/70">
              {String(count).padStart(2, "0")}
            </span>
          </div>

          {/* Clothing Rail Stage */}
          <div className="relative flex h-[360px] w-full items-center justify-center sm:h-[420px] lg:h-[480px]">
            <div
              className="relative flex h-full w-full items-center justify-center"
              style={{ transform: "rotate(-3deg)" }}
            >
              {/* Rail Line */}
              <div
                ref={railLineRef}
                className="absolute top-12 left-4 max-w-[calc(100%-2rem)] h-1 rounded-full bg-charcoal shadow-xs transition-all lg:left-8"
                style={{ width: "min(520px, calc(100% - 2rem))" }}
              >
                <span className="absolute -left-1.5 -top-1 size-3 rounded-full bg-charcoal/90 ring-2 ring-page" />
              </div>

              {/* Garments Stack */}
              <div className="relative top-3 h-[320px] w-full max-w-[480px] sm:h-[380px] sm:max-w-[440px]">
                {items.map((item, index) => {
                  const isCurrent = index === displayedIndex;
                  return (
                    <div
                      key={item.id}
                      ref={setCardRef(index)}
                      className="absolute inset-0 flex flex-col items-center justify-center will-change-transform"
                      style={{
                        transformOrigin: "50% 0%",
                      }}
                    >
                      <div className="relative z-20 -mb-4 w-40">
                        <GarmentHanger />
                      </div>

                      <div
                        ref={isCurrent ? activeGarmentRef : null}
                        className={`relative aspect-4/5 w-full max-w-[300px] overflow-hidden rounded-2xl border border-line/70 bg-surface/90 p-3 shadow-lg backdrop-blur-xs transition-shadow duration-300 sm:max-w-[340px] lg:max-w-[380px] ${isCurrent ? "product-rail-sway ring-1 ring-accent/30" : ""}`}
                      >
                        <div className="relative h-full w-full overflow-hidden rounded-xl bg-page/50">
                          <Image
                            src={item.image}
                            alt={item.title}
                            fill
                            sizes="(min-width: 1024px) 400px, 300px"
                            priority={index < 2}
                            className="object-contain object-center transition-transform duration-700 hover:scale-105"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Product Detail Text */}
          <div ref={textContainerRef} className="flex flex-col justify-center">
            <div ref={badgeRef}>
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-[11px] font-bold tracking-wider text-charcoal uppercase backdrop-blur-xs">
                <Sparkles className="size-3.5 text-highlight" />
                <span>{activeItem.badge}</span>
              </div>
            </div>

            <h3
              ref={titleRef}
              className="mt-3 text-h3 font-black tracking-tight text-ink sm:text-3xl"
            >
              {activeItem.title}
              <span className="block font-normal italic text-muted text-xl sm:text-2xl">
                in {activeItem.colorName}
              </span>
            </h3>

            <p ref={descRef} className="mt-2.5 max-w-md text-body text-muted line-clamp-2">
              {activeItem.description}
            </p>

            <dl ref={specsRef} className="mt-4 space-y-1.5 border-t border-line pt-3 text-body-sm">
              <div className="flex justify-between gap-4">
                <dt className="font-medium text-subtle">Material</dt>
                <dd className="font-semibold text-ink">{activeItem.material}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="font-medium text-subtle">Fit</dt>
                <dd className="font-semibold text-ink">{activeItem.fit}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="font-medium text-subtle">Sizes</dt>
                <dd className="font-semibold text-ink">{activeItem.sizes}</dd>
              </div>
            </dl>

            <div ref={priceRowRef} className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="text-h3 font-black tracking-tight text-ink">{activeItem.price}</span>
              <span
                ref={tagRef}
                className="rounded bg-highlight-soft px-2.5 py-0.5 text-[11px] font-bold text-highlight uppercase tracking-wider"
              >
                {activeItem.tag}
              </span>
            </div>

            <div ref={buttonsRef} className="mt-6 flex flex-wrap items-center gap-3">
              <ButtonLink
                href={activeItem.href}
                variant="primary"
                size="md"
                className="shadow-sm transition-transform hover:scale-102"
              >
                {activeItem.ctaText}
              </ButtonLink>

              <ButtonLink
                href="/shop"
                variant="secondary"
                size="md"
                className="shadow-xs transition-colors"
              >
                View Catalog
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
