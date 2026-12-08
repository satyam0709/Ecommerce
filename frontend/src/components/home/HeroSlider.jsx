"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CategoryCards } from "@/components/home/CategoryCards";
import { TrustStrip } from "@/components/home/TrustStrip";
import { Container } from "@/components/ui/Container";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils/cn";

const HERO_SLIDES = [
  {
    id: "everyday-edit",
    image: "/hero/hero-1.webp",
    alt: "Smiling family of four wearing coordinated linen and cotton essentials",
    objectPosition: "object-[72%_top] md:object-[64%_top] lg:object-[56%_top] xl:object-[60%_top]",
    eyebrow: "THE EVERYDAY EDIT",
    titleRegular: "Style for",
    titleItalic: "Everyone",
    subtitle: "Trendy, comfortable & high-quality clothing for Men, Women & Kids.",
    primaryCta: { label: "Shop Collection", href: "/shop" },
    secondaryCta: { label: "New Arrivals", href: "/shop?sort=latest" },
  },
  {
    id: "sale",
    image: "/hero/hero-2.webp",
    alt: "Couple walking in warm sunlight dressed in a terracotta midi dress and relaxed cream linen shirt",
    objectPosition: "object-[68%_top] md:object-[64%_top] lg:object-[56%_top] xl:object-[62%_top]",
    eyebrow: "SALE",
    titleRegular: "Smart Looks,",
    titleItalic: "Smaller Prices",
    subtitle: "Up to 30% off on selected styles for him and her.",
    noSaleSubtitle: "Handpicked styles at great prices",
    primaryCta: { label: "Shop Sale", href: "/shop?discounted=true" },
    secondaryCta: { label: "New Arrivals", href: "/shop?sort=latest" },
  },
  {
    id: "kids-collection",
    image: "/hero/hero-3.webp",
    alt: "Three joyful children laughing in comfortable cotton tees, polo shirt, and floral dress",
    objectPosition: "object-[70%_top] md:object-[64%_top] lg:object-[56%_top] xl:object-[60%_top]",
    eyebrow: "KIDS COLLECTION",
    titleRegular: "Made for",
    titleItalic: "Playtime",
    subtitle: "Soft, comfortable and durable clothing for little ones.",
    primaryCta: { label: "Shop Kids", href: "/shop?category=kids" },
    secondaryCta: { label: "New Arrivals", href: "/shop?sort=latest" },
  },
];

const AUTO_ADVANCE_MS = 6000;
const SWIPE_THRESHOLD_PX = 40;

export function HeroSlider({ hasSale = true, maxDiscountPercent = 30, embedded = false }) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const touchStartRef = useRef(null);
  const totalSlides = HERO_SLIDES.length;

  const goTo = useCallback(
    (index) => {
      setActiveIndex(((index % totalSlides) + totalSlides) % totalSlides);
    },
    [totalSlides],
  );

  const nextSlide = useCallback(() => {
    setActiveIndex((current) => (current + 1) % totalSlides);
  }, [totalSlides]);

  const prevSlide = useCallback(() => {
    setActiveIndex((current) => (current - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  useEffect(() => {
    if (prefersReducedMotion || isPaused) return undefined;
    const timer = window.setInterval(nextSlide, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, isPaused, nextSlide]);

  const handleKeyDown = (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      prevSlide();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      nextSlide();
    }
  };

  const handleTouchStart = (event) => {
    const touch = event.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches?.[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) nextSlide();
      else prevSlide();
    }
  };

  const formatCounter = (num) => String(num).padStart(2, "0");

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured seasonal collections"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsPaused(false);
        }
      }}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={cn(
        "relative flex w-full flex-col justify-end overflow-hidden bg-page md:justify-center",
        embedded
          ? "h-full"
          : "border-b border-line min-h-[calc(100svh-var(--header-offset,108px))] lg:h-[clamp(620px,calc(100svh-var(--header-offset,108px)),760px)]",
      )}
    >
      {/* Invisible anchor for ScrollStory video grow transition */}
      <div
        data-story-anchor
        aria-hidden="true"
        className="pointer-events-none absolute top-[22%] right-[16%] hidden h-[220px] w-[180px] rounded-3xl opacity-0 md:block"
      />
      {/* Background slides with 600ms cross-fade */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {HERO_SLIDES.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={slide.id}
              className={cn(
                "absolute inset-0",
                prefersReducedMotion
                  ? "transition-none"
                  : "transition-opacity duration-[600ms] ease-out",
                isActive ? "opacity-100" : "opacity-0",
              )}
            >
              <Image
                src={slide.image}
                alt={slide.alt}
                fill
                sizes="100vw"
                quality={80}
                priority={index === 0}
                className={cn("object-cover", slide.objectPosition)}
              />
            </div>
          );
        })}

        {/* Mobile bottom-up cream readability gradient (keeps faces visible above) */}
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(245_241_232/0.98)_0%,rgb(245_241_232/0.95)_45%,rgb(245_241_232/0.55)_58%,rgb(245_241_232/0.04)_70%)] md:hidden" />

        {/* Desktop left-to-right cream readability gradient (~90% left fading to transparent by ~55%) */}
        <div className="hidden md:block md:absolute md:inset-0 md:bg-[linear-gradient(90deg,rgb(245_241_232/0.96)_0%,rgb(245_241_232/0.88)_34%,rgb(245_241_232/0.42)_49%,rgb(245_241_232/0)_60%)]" />
      </div>

      {/* Foreground Content + Right Category Stack */}
      <Container
        className={cn(
          "relative z-10 flex w-full max-w-[1400px] flex-col justify-end px-5 sm:px-6 md:flex-row md:items-center md:justify-between md:gap-6 lg:px-10",
          embedded ? "pt-[22svh] pb-5 md:py-6" : "pt-[33svh] pb-7 md:py-12",
        )}
      >
        {/* Left column: Active slide copy, CTAs, TrustStrip, Slider controls */}
        <div className="flex w-full max-w-[490px] flex-col lg:max-w-[540px]">
          <div className="relative grid">
            {HERO_SLIDES.map((slide, index) => {
              const isActive = index === activeIndex;
              const subtitleText =
                slide.id === "sale"
                  ? hasSale
                    ? `Up to ${maxDiscountPercent}% off on selected styles for him and her.`
                    : slide.noSaleSubtitle
                  : slide.subtitle;

              return (
                <div
                  key={slide.id}
                  aria-hidden={!isActive}
                  inert={!isActive}
                  className={cn(
                    "col-start-1 row-start-1",
                    prefersReducedMotion
                      ? "transition-none"
                      : "transition-opacity duration-[600ms] ease-out",
                    isActive ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0",
                  )}
                >
                  <p className="text-label-sm font-semibold tracking-[0.2em] text-accent uppercase">
                    {slide.eyebrow}
                  </p>

                  {isActive ? (
                    <h1
                      className={cn(
                        "font-display text-[clamp(44px,7vw,88px)] leading-[1.02] font-normal tracking-[-0.025em] text-ink",
                        embedded ? "mt-2" : "mt-3",
                      )}
                    >
                      <span className="block font-normal">{slide.titleRegular}</span>
                      <span className="block font-normal italic">{slide.titleItalic}</span>
                    </h1>
                  ) : (
                    <p
                      aria-hidden="true"
                      className={cn(
                        "font-display text-[clamp(44px,7vw,88px)] leading-[1.02] font-normal tracking-[-0.025em] text-ink",
                        embedded ? "mt-2" : "mt-3",
                      )}
                    >
                      <span className="block font-normal">{slide.titleRegular}</span>
                      <span className="block font-normal italic">{slide.titleItalic}</span>
                    </p>
                  )}

                  <p
                    className={cn(
                      "max-w-md text-body text-muted sm:text-body-lg",
                      embedded ? "mt-3" : "mt-4",
                    )}
                  >
                    {subtitleText}
                  </p>

                  <div
                    className={cn(
                      "flex flex-col gap-3 sm:flex-row sm:items-center",
                      embedded ? "mt-5" : "mt-6 sm:mt-7",
                    )}
                  >
                    <Link
                      href={slide.primaryCta.href}
                      tabIndex={isActive ? undefined : -1}
                      className="inline-flex w-full items-center justify-center rounded-full bg-inverse px-7 py-3.5 text-label-md font-semibold text-on-inverse transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:w-auto"
                    >
                      {slide.primaryCta.label}
                    </Link>
                    <Link
                      href={slide.secondaryCta.href}
                      tabIndex={isActive ? undefined : -1}
                      className="inline-flex w-full items-center justify-center rounded-full border border-ink/35 bg-page/75 px-7 py-3.5 text-label-md font-semibold text-ink backdrop-blur-xs transition-colors hover:border-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:w-auto"
                    >
                      {slide.secondaryCta.label}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* TrustStrip below CTAs */}
          <TrustStrip className={embedded ? "mt-5" : "mt-6 sm:mt-7"} />

          {/* Bottom-left counter & round prev/next controls */}
          <div className={cn("flex items-center gap-4", embedded ? "mt-4" : "mt-5 sm:mt-7")}>
            <div
              className="flex items-center gap-2.5 text-label-sm font-semibold tracking-wider text-ink tabular-nums"
              aria-live="polite"
            >
              <span>{formatCounter(activeIndex + 1)}</span>
              <span aria-hidden="true" className="inline-block h-px w-8 bg-ink/45" />
              <span className="text-muted">{formatCounter(totalSlides)}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous slide"
                className="inline-flex size-9 items-center justify-center rounded-full border border-ink/35 bg-surface text-ink shadow-sm transition-colors hover:border-inverse hover:bg-inverse hover:text-on-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next slide"
                className="inline-flex size-9 items-center justify-center rounded-full border border-ink/35 bg-surface text-ink shadow-sm transition-colors hover:border-inverse hover:bg-inverse hover:text-on-inverse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            </div>

            <div className="sr-only" aria-label="Slide selector">
              {HERO_SLIDES.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`Go to slide ${idx + 1}: ${slide.eyebrow}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right column (desktop >=1024px only): 4 stacked category cards */}
        <CategoryCards />
      </Container>
    </section>
  );
}
