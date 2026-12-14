"use client";

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import BlurText from "@/components/BlurText";
import { CategoryCards } from "@/components/home/CategoryCards";
import { HeroSpotlight, ScrollCue, SeasonBadge, useHeroPointer } from "@/components/home/HeroDecor";
import { Marquee } from "@/components/home/Marquee";
import { TrustStrip } from "@/components/home/TrustStrip";
import { Container } from "@/components/ui/Container";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils/cn";

const EASE = [0.22, 1, 0.36, 1];
const AUTO_ADVANCE_MS = 6000;
const SWIPE_DISTANCE_PX = 80;
const SWIPE_VELOCITY = 500;

const HERO_SLIDES = [
  {
    id: "everyday-edit",
    image: "/hero/hero-1.webp",
    alt: "Smiling family of four wearing coordinated linen and cotton essentials",
    objectPosition: "object-[72%_top] md:object-[62%_top] lg:object-[85%_top] xl:object-[100%_top]",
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
    objectPosition: "object-[72%_top] md:object-[74%_top] lg:object-[78%_top] xl:object-[82%_top]",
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
    objectPosition: "object-[72%_top] md:object-[74%_top] lg:object-[78%_top] xl:object-[82%_top]",
    eyebrow: "KIDS COLLECTION",
    titleRegular: "Made for",
    titleItalic: "Playtime",
    subtitle: "Soft, comfortable and durable clothing for little ones.",
    primaryCta: { label: "Shop Kids", href: "/shop?category=kids" },
    secondaryCta: { label: "New Arrivals", href: "/shop?sort=latest" },
  },
];

export function HeroSlider({ hasSale = true, maxDiscountPercent = 30, embedded = false }) {
  const reducedMotion = usePrefersReducedMotion();
  const [[activeIndex, direction, isTransition], setSlide] = useState([0, 1, false]);
  const [isPaused, setIsPaused] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  const sectionRef = useRef(null);
  const remainingMsRef = useRef(AUTO_ADVANCE_MS);
  const timerStartRef = useRef(0);

  const totalSlides = HERO_SLIDES.length;
  const activeSlide = HERO_SLIDES[activeIndex];

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], [0, 80]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -40]);
  const contentOpacity = useTransform(scrollYProgress, [0, 1], [1, 0.3]);

  const parallaxActive = isDesktop && !reducedMotion;
  const pointer = useHeroPointer(parallaxActive);

  const goTo = useCallback(
    (index, dir = 1) => {
      remainingMsRef.current = AUTO_ADVANCE_MS;
      setSlide([((index % totalSlides) + totalSlides) % totalSlides, dir, true]);
    },
    [totalSlides],
  );

  const nextSlide = useCallback(() => {
    remainingMsRef.current = AUTO_ADVANCE_MS;
    setSlide(([current]) => [(current + 1) % totalSlides, 1, true]);
  }, [totalSlides]);

  const prevSlide = useCallback(() => {
    remainingMsRef.current = AUTO_ADVANCE_MS;
    setSlide(([current]) => [(current - 1 + totalSlides) % totalSlides, -1, true]);
  }, [totalSlides]);

  useEffect(() => {
    if (reducedMotion || isPaused) return undefined;
    timerStartRef.current = Date.now();
    const timer = window.setTimeout(() => {
      remainingMsRef.current = AUTO_ADVANCE_MS;
      setSlide(([current]) => [(current + 1) % totalSlides, 1, true]);
    }, remainingMsRef.current);

    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - timerStartRef.current;
      remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsed);
    };
  }, [activeIndex, isPaused, reducedMotion, totalSlides]);

  const handleKeyDown = (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      prevSlide();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      nextSlide();
    }
  };

  const handleDragEnd = (_event, info) => {
    if (reducedMotion) return;
    if (info.offset.x < -SWIPE_DISTANCE_PX || info.velocity.x < -SWIPE_VELOCITY) {
      nextSlide();
    } else if (info.offset.x > SWIPE_DISTANCE_PX || info.velocity.x > SWIPE_VELOCITY) {
      prevSlide();
    }
  };

  const formatCounter = (num) => String(num).padStart(2, "0");
  const slideSubtitle =
    activeSlide.id === "sale"
      ? hasSale
        ? `Up to ${maxDiscountPercent}% off on selected styles for him and her.`
        : activeSlide.noSaleSubtitle
      : activeSlide.subtitle;

  const enterX = reducedMotion || !isTransition ? 0 : 30 * direction;

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label="Featured seasonal collections"
      onMouseEnter={() => setIsPaused(true)}
      onMouseMove={pointer.onMouseMove}
      onMouseLeave={() => {
        setIsPaused(false);
        pointer.onMouseLeave();
      }}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsPaused(false);
        }
      }}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative flex w-full flex-col justify-between overflow-hidden bg-gradient-to-r from-[#FBF5EE] via-[#F3E3D3] to-[#E8C9A8]",
        embedded
          ? "h-full"
          : "border-b border-line min-h-[calc(100svh-var(--header-offset,108px))] lg:min-h-[clamp(640px,calc(100svh-var(--header-offset,108px)),780px)]",
      )}
    >
      <style>{`
        @keyframes heroProgressFill {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        @keyframes heroShine {
          0% { transform: translateX(0) skewX(-12deg); }
          45%, 100% { transform: translateX(520%) skewX(-12deg); }
        }
      `}</style>

      {/* Invisible anchor for ScrollStory video grow transition */}
      <div
        data-story-anchor
        aria-hidden="true"
        className="pointer-events-none absolute top-[22%] right-[24%] hidden h-[220px] w-[180px] rounded-3xl opacity-0 md:block"
      />

      {/* Background slides smoothly blended into the warm gradient (kept clear of right CategoryCards column) */}
      <motion.div
        style={parallaxActive ? { y: bgY, x: pointer.imgX } : undefined}
        className="pointer-events-none absolute inset-0 z-[1]"
        aria-hidden="true"
      >
        <AnimatePresence initial={false} mode="sync">
          <motion.div
            key={activeSlide.id}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.06 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: reducedMotion ? 0.15 : 0.8, ease: EASE },
              scale: { duration: 8, ease: "easeOut" },
            }}
            className="absolute inset-0 will-change-transform md:left-[28%] lg:left-[30%] lg:right-[195px] xl:right-[215px] md:[mask-image:linear-gradient(to_right,transparent_0%,black_20%,black_94%,transparent_100%)]"
          >
            <Image
              src={activeSlide.image}
              alt={activeSlide.alt}
              fill
              sizes="(min-width: 1024px) 55vw, 100vw"
              quality={85}
              priority={activeIndex === 0}
              className={cn("object-cover", activeSlide.objectPosition)}
            />
          </motion.div>
        </AnimatePresence>

        {/* Mobile bottom-up readability fade */}
        <div className="absolute inset-0 bg-[linear-gradient(0deg,#FBF5EE_0%,rgba(251,245,238,0.92)_42%,rgba(251,245,238,0.45)_64%,transparent_84%)] md:hidden" />
      </motion.div>

      {/* Warm light that follows the cursor (desktop) */}
      <HeroSpotlight spotlight={pointer.spotlight} enabled={parallaxActive} />

      {/* Seasonal badge: pulsing halo + rotating text ring */}
      <SeasonBadge maxDiscountPercent={maxDiscountPercent} reducedMotion={reducedMotion} />

      {/* Foreground Content + Separate Right Category Column */}
      <motion.div
        drag={reducedMotion ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        dragDirectionLock
        onDragEnd={handleDragEnd}
        className="relative z-10 flex w-full flex-1 items-center touch-pan-y"
      >
        <Container
          className={cn(
            "flex w-full flex-col justify-end gap-8 lg:flex-row lg:items-center lg:justify-between",
            embedded ? "pt-[22svh] pb-6 md:py-8" : "pt-[28svh] pb-8 md:py-12",
          )}
        >
          {/* Left column: Slide copy, CTAs, TrustStrip, Counter & Controls */}
          <motion.div
            style={parallaxActive ? { y: contentY, opacity: contentOpacity, x: pointer.textX } : undefined}
            className="flex w-full max-w-xl flex-col"
          >
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeSlide.id}
                custom={direction}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 1 }}
                animate={{ opacity: 1 }}
                exit={
                  reducedMotion
                    ? { opacity: 0, transition: { duration: 0.15 } }
                    : { opacity: 0, y: -20, transition: { duration: 0.35, ease: EASE } }
                }
              >
                {/* Eyebrow */}
                <motion.p
                  initial={reducedMotion ? false : { opacity: 0, y: 16, x: enterX }}
                  animate={{ opacity: 1, y: 0, x: 0 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.55,
                    delay: reducedMotion ? 0 : 0.1,
                    ease: EASE,
                  }}
                  className="text-label-sm font-semibold tracking-[0.22em] text-accent uppercase"
                >
                  {activeSlide.eyebrow}
                </motion.p>

                {/* H1 Mask Reveal (Line 1 & Line 2) */}
                <h1
                  className={cn(
                    "font-display text-[clamp(44px,7vw,88px)] leading-[1.02] font-bold tracking-[-0.025em] text-ink",
                    embedded ? "mt-2.5" : "mt-3.5",
                  )}
                >
                  {activeSlide.id === "everyday-edit" ? (
                    <>
                      <span className="block overflow-hidden">
                        <BlurText
                          as="span"
                          text={activeSlide.titleRegular}
                          className="font-bold"
                          color="#1F1B18"
                          animateBy="words"
                          direction="top"
                          delay={220}
                          stepDuration={0.35}
                          trigger="view"
                        />
                      </span>
                      <span className="block overflow-hidden">
                        <BlurText
                          as="span"
                          text={activeSlide.titleItalic}
                          className="font-bold italic"
                          color="#B5472B"
                          animateBy="words"
                          direction="top"
                          delay={220}
                          stepDuration={0.35}
                          trigger="view"
                        />
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="block overflow-hidden">
                        <motion.span
                          className="block font-bold"
                          initial={reducedMotion ? false : { y: "100%", x: enterX }}
                          animate={{ y: "0%", x: 0 }}
                          transition={{
                            duration: reducedMotion ? 0 : 0.65,
                            delay: reducedMotion ? 0 : 0.18,
                            ease: EASE,
                          }}
                        >
                          {activeSlide.titleRegular}
                        </motion.span>
                      </span>
                      <span className="block overflow-hidden">
                        <motion.span
                          className="block font-bold italic text-accent"
                          initial={reducedMotion ? false : { y: "100%", x: enterX }}
                          animate={{ y: "0%", x: 0 }}
                          transition={{
                            duration: reducedMotion ? 0 : 0.65,
                            delay: reducedMotion ? 0 : 0.3,
                            ease: EASE,
                          }}
                        >
                          {activeSlide.titleItalic}
                        </motion.span>
                      </span>
                    </>
                  )}
                </h1>

                {/* Subtitle */}
                <motion.p
                  initial={reducedMotion ? false : { opacity: 0, y: 16, x: enterX }}
                  animate={{ opacity: 1, y: 0, x: 0 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.55,
                    delay: reducedMotion ? 0 : 0.42,
                    ease: EASE,
                  }}
                  className={cn(
                    "max-w-md text-body font-medium text-muted sm:text-body-lg",
                    embedded ? "mt-3" : "mt-4",
                  )}
                >
                  {slideSubtitle}
                </motion.p>

                {/* Primary & Secondary Buttons */}
                <div
                  className={cn(
                    "flex flex-col gap-3.5 sm:flex-row sm:items-center",
                    embedded ? "mt-6" : "mt-7 sm:mt-8",
                  )}
                >
                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0, y: 16, x: enterX }}
                    animate={{ opacity: 1, y: 0, x: 0 }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.55,
                      delay: reducedMotion ? 0 : 0.5,
                      ease: EASE,
                    }}
                    whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                    className="w-full sm:w-auto"
                  >
                    <Link
                      href={activeSlide.primaryCta.href}
                      className="group relative inline-flex w-full items-center justify-center gap-2.5 overflow-hidden rounded-full bg-accent px-8 py-4 text-base font-semibold text-on-accent shadow-[0_14px_30px_-8px_rgb(181_71_43/0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_18px_36px_-8px_rgb(181_71_43/0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:w-auto"
                    >
                      {!reducedMotion && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-white/30"
                          style={{ animation: "heroShine 4.5s ease-in-out 1.8s infinite" }}
                        />
                      )}
                      <span>{activeSlide.primaryCta.label}</span>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1.5"
                      />
                    </Link>
                  </motion.div>

                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0, y: 16, x: enterX }}
                    animate={{ opacity: 1, y: 0, x: 0 }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.55,
                      delay: reducedMotion ? 0 : 0.58,
                      ease: EASE,
                    }}
                    whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                    className="w-full sm:w-auto"
                  >
                    <Link
                      href={activeSlide.secondaryCta.href}
                      className="inline-flex w-full items-center justify-center rounded-full border-2 border-accent bg-surface/85 px-7 py-3.5 text-label-md font-semibold text-accent backdrop-blur-xs transition-all duration-300 hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:w-auto"
                    >
                      {activeSlide.secondaryCta.label}
                    </Link>
                  </motion.div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Divider + TrustStrip below CTAs */}
            <div className={cn("border-t border-charcoal/15 pt-5", embedded ? "mt-6" : "mt-7 sm:mt-8")}>
              <TrustStrip />
            </div>

            {/* Bottom-left counter, progress indicator & prev/next controls */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                duration: reducedMotion ? 0 : 0.6,
                delay: reducedMotion ? 0 : 0.85,
                ease: EASE,
              }}
              className={cn("flex items-center gap-4", embedded ? "mt-4" : "mt-5 sm:mt-7")}
            >
              <div
                className="flex items-center gap-2.5 text-label-sm font-semibold tracking-wider text-ink tabular-nums"
                aria-live="polite"
              >
                <div className="relative h-5 w-6 overflow-hidden">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={activeIndex}
                      initial={reducedMotion ? false : { y: "100%", opacity: 0 }}
                      animate={{ y: "0%", opacity: 1 }}
                      exit={reducedMotion ? undefined : { y: "-100%", opacity: 0 }}
                      transition={{ duration: reducedMotion ? 0 : 0.4, ease: EASE }}
                      className="absolute inset-0 flex items-center"
                    >
                      {formatCounter(activeIndex + 1)}
                    </motion.span>
                  </AnimatePresence>
                </div>

                {/* Progress bar between 01 and 03 */}
                <span
                  aria-hidden="true"
                  className="relative inline-block h-[2px] w-10 overflow-hidden rounded-full bg-line-strong"
                >
                  {reducedMotion ? (
                    <span className="block size-full bg-accent" />
                  ) : (
                    <span
                      key={activeIndex}
                      className="block size-full origin-left bg-accent"
                      style={{
                        animation: `heroProgressFill ${AUTO_ADVANCE_MS}ms linear forwards`,
                        animationPlayState: isPaused ? "paused" : "running",
                      }}
                    />
                  )}
                </span>

                <span className="text-muted">{formatCounter(totalSlides)}</span>
              </div>

              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  onClick={prevSlide}
                  aria-label="Previous slide"
                  whileHover={reducedMotion ? undefined : { scale: 1.08 }}
                  whileTap={reducedMotion ? undefined : { scale: 0.94 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="group inline-flex size-9 items-center justify-center rounded-full border border-accent/45 bg-surface text-accent shadow-sm transition-colors duration-200 hover:border-accent hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <ChevronLeft
                    aria-hidden="true"
                    className="size-4 transition-transform duration-200 group-hover:-translate-x-[3px]"
                  />
                </motion.button>
                <motion.button
                  type="button"
                  onClick={nextSlide}
                  aria-label="Next slide"
                  whileHover={reducedMotion ? undefined : { scale: 1.08 }}
                  whileTap={reducedMotion ? undefined : { scale: 0.94 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className="group inline-flex size-9 items-center justify-center rounded-full border border-accent bg-accent text-on-accent shadow-sm transition-colors duration-200 hover:border-accent-hover hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 transition-transform duration-200 group-hover:translate-x-[3px]"
                  />
                </motion.button>
              </div>

              <div className="sr-only" aria-label="Slide selector">
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => goTo(idx, idx > activeIndex ? 1 : -1)}
                    aria-label={`Go to slide ${idx + 1}: ${slide.eyebrow}`}
                  />
                ))}
              </div>
            </motion.div>
          </motion.div>

          {/* Right column: dedicated category cards outside photo faces */}
          <CategoryCards />
        </Container>
      </motion.div>

      {!embedded && <ScrollCue reducedMotion={reducedMotion} />}

      <Marquee />
    </section>
  );
}