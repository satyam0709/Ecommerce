"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const HERO_JACKETS = [
  {
    id: "olive-utility",
    title: "Olive Utility Jacket",
    tag: "Men",
    frontSrc: "/cutouts/public/cutouts/olive_jacket_front.png",
    href: "/product/olive-utility-jacket",
    zIndex: "z-10",
  },
  {
    id: "signature-black",
    title: "Signature Black Bomber",
    tag: "Men",
    frontSrc: "/cutouts/public/cutouts/black_jacket_front.png",
    href: "/product/signature-black-bomber",
    zIndex: "z-20",
  },
  {
    id: "cream-bomber",
    title: "Cream Bomber Jacket",
    tag: "Girls",
    frontSrc: "/cutouts/public/cutouts/Cream_bomber_jacket_front.png",
    href: "/product/cream-bomber-jacket",
    zIndex: "z-10",
  },
];

// Two extra garments that slide in from the sides while the row spreads,
// so the full width of the stage is filled with clothing only (desktop).
const HERO_EXTRAS = [
  {
    id: "tailored-blazer-row",
    title: "Structured Blazer",
    side: -1,
    frontSrc: "/cutouts/public/cutouts/Blazer_front.png",
    href: "/product/structured-blazer",
  },
  {
    id: "denim-layer-row",
    title: "Indigo Denim Jacket",
    side: 1,
    frontSrc: "/cutouts/public/cutouts/Denim_jacket_front.png",
    href: "/product/indigo-denim-jacket",
  },
];

const FLOATING_ACCESSORIES = [
  {
    id: "tailored-blazer",
    label: "Tailored Blazer",
    src: "/cutouts/public/cutouts/Blazer_front.png",
    className: "top-6 right-6 sm:right-12 lg:top-8 lg:right-16",
    depth: 18,
    delay: "0s",
  },
  {
    id: "denim-layer",
    label: "Denim Layer",
    src: "/cutouts/public/cutouts/Denim_jacket_front.png",
    className: "bottom-8 right-6 sm:right-14 lg:bottom-10 lg:right-20",
    depth: -14,
    delay: "1.4s",
  },
];

export function Hero() {
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const headlineRef = useRef(null);
  const jacketRefs = useRef([]);
  const jacketInnerRefs = useRef([]);
  const extraRefs = useRef([]);
  const floatingWrapRefs = useRef([]);
  const floatingShiftRefs = useRef([]);

  const handlePointerMove = (event) => {
    if (reducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;

    FLOATING_ACCESSORIES.forEach((acc, idx) => {
      const el = floatingShiftRefs.current[idx];
      if (!el) return;
      el.style.transform = `translate3d(${(nx * acc.depth).toFixed(1)}px, ${(ny * acc.depth * 0.7).toFixed(1)}px, 0)`;
    });
  };

  const handlePointerLeave = () => {
    FLOATING_ACCESSORIES.forEach((_, idx) => {
      const el = floatingShiftRefs.current[idx];
      if (el) el.style.transform = "translate3d(0px, 0px, 0)";
    });
  };

  // On-load entrance: 3 jackets rise in one by one
  useEffect(() => {
    if (reducedMotion) return undefined;
    const targets = jacketInnerRefs.current.filter(Boolean);
    if (targets.length === 0) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { y: 72, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          stagger: 0.16,
          ease: "power3.out",
          clearProps: "transform",
        },
      );
    }, stageRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  // Pinned ScrollTrigger choreography: fade headline -> spread row
  useEffect(() => {
    if (reducedMotion) return undefined;
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return undefined;

    gsap.registerPlugin(ScrollTrigger);

    const getRowMetrics = () => {
      const w = stage.clientWidth || window.innerWidth;
      const jacketW = Math.min(355, Math.max(210, w * 0.26));
      const step = Math.min(w * 0.19, 350);
      const scale = Math.min(1.1, step / (jacketW * 0.92));
      return { w, step, scale, isDesktop: w >= 768 };
    };

    const getExtraLayout = (side) => {
      const { step, scale, isDesktop } = getRowMetrics();
      return {
        start: { x: side * (step * 2 + 110), y: 24, scale: scale * 0.8, opacity: 0 },
        row: { x: side * step * 2, y: 0, scale, opacity: isDesktop ? 1 : 0 },
      };
    };

    const getLayout = (idx) => {
      const w = stage.clientWidth || window.innerWidth;
      const h = stage.clientHeight || window.innerHeight;
      const isDesktop = w >= 768;

      if (isDesktop) {
        const stackCenterX = w * 0.19;
        const stackStep = Math.min(w * 0.125, 160);
        const offsetIdx = idx - 1;
        const initial = {
          x: stackCenterX + offsetIdx * stackStep,
          y: idx === 1 ? -14 : 14,
          rotation: 0,
          scale: idx === 1 ? 1.05 : 0.94,
        };
        const { step, scale: rowScale } = getRowMetrics();
        const row = {
          x: offsetIdx * step,
          y: 0,
          rotation: 0,
          scale: rowScale,
        };
        return { initial, row, exitY: -h * 0.36 };
      }

      const offsetIdx = idx - 1;
      const jacketW = Math.min(355, Math.max(132, w * 0.37));
      const initialStep = Math.min(w * 0.24, jacketW * 0.68);
      const rowStep = Math.min(w * 0.3, (w - jacketW - 20) * 0.5);
      const initialY = Math.min(h * 0.24, Math.max(115, h * 0.21));
      const initial = {
        x: offsetIdx * initialStep,
        y: initialY + (idx === 1 ? -8 : 10),
        rotation: offsetIdx * 2.5,
        scale: idx === 1 ? 1.04 : 0.92,
      };
      const row = {
        x: offsetIdx * Math.max(initialStep, rowStep),
        y: 0,
        rotation: 0,
        scale: Math.min(1.06, Math.max(0.92, (w * 0.3) / jacketW)),
      };
      return { initial, row, exitY: -h * 0.36 };
    };

    const ctx = gsap.context(() => {
      const jackets = jacketRefs.current.filter(Boolean);
      const floaters = floatingWrapRefs.current.filter(Boolean);
      const extras = extraRefs.current;

      jackets.forEach((el, idx) => {
        const { initial } = getLayout(idx);
        gsap.set(el, initial);
      });

      HERO_EXTRAS.forEach((item, idx) => {
        const el = extras[idx];
        if (el) gsap.set(el, getExtraLayout(item.side).start);
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: () => `top ${Math.round(section.offsetTop)}px`,
          end: "bottom bottom",
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
        onUpdate: () => {
          if (headlineRef.current) {
            headlineRef.current.style.pointerEvents = tl.progress() > 0.22 ? "none" : "auto";
          }
          extras.forEach((el) => {
            if (el) el.style.pointerEvents = tl.progress() > 0.3 ? "auto" : "none";
          });
        },
      });

      if (headlineRef.current) {
        tl.fromTo(
          headlineRef.current,
          { opacity: 1, y: 0 },
          { opacity: 0, y: -36, duration: 0.25, ease: "power2.in", immediateRender: false },
          0,
        );
      }

      if (floaters.length > 0) {
        tl.fromTo(
          floaters,
          { opacity: 1, y: 0 },
          { opacity: 0, y: -24, duration: 0.22, ease: "power2.in", immediateRender: false },
          0,
        );
      }

      // Phase 1 (0 -> 0.42): Spread upright overlapping jackets into an evenly spaced centered row
      jackets.forEach((el, idx) => {
        tl.fromTo(
          el,
          {
            x: () => getLayout(idx).initial.x,
            y: () => getLayout(idx).initial.y,
            rotation: () => getLayout(idx).initial.rotation,
            scale: () => getLayout(idx).initial.scale,
          },
          {
            x: () => getLayout(idx).row.x,
            y: () => getLayout(idx).row.y,
            rotation: () => getLayout(idx).row.rotation,
            scale: () => getLayout(idx).row.scale,
            duration: 0.42,
            ease: "power2.out",
            immediateRender: false,
          },
          0,
        );
      });

      // Side garments join the row so the whole stage width is clothing
      HERO_EXTRAS.forEach((item, idx) => {
        const el = extras[idx];
        if (!el) return;
        tl.fromTo(
          el,
          {
            x: () => getExtraLayout(item.side).start.x,
            y: () => getExtraLayout(item.side).start.y,
            scale: () => getExtraLayout(item.side).start.scale,
            opacity: () => getExtraLayout(item.side).start.opacity,
          },
          {
            x: () => getExtraLayout(item.side).row.x,
            y: () => getExtraLayout(item.side).row.y,
            scale: () => getExtraLayout(item.side).row.scale,
            opacity: () => getExtraLayout(item.side).row.opacity,
            duration: 0.36,
            ease: "power2.out",
            immediateRender: false,
          },
          0.06,
        );
      });

      // Short settle hold before scrolling onward
      tl.to({}, { duration: 0.15 }, 0.42);
    }, sectionRef);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => ScrollTrigger.refresh())
        : null;
    observer?.observe(stage);

    return () => {
      observer?.disconnect();
      ctx.revert();
    };
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <section
        aria-label="Hero showcase"
        className="relative border-b border-line bg-page py-16 text-ink md:py-24"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 md:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <div className="max-w-lg">
            <p className="text-label-sm font-semibold tracking-[0.2em] text-accent uppercase">
              Atelier Autumn / Winter
            </p>
            <h1 className="mt-3 font-display text-display text-ink">Tailored for every day</h1>
            <p className="mt-4 max-w-md text-body-lg text-muted">
              Effortless outerwear and natural-fibre essentials cut to layer, move, and last.
            </p>
            <div className="mt-7">
              <ButtonLink href="/shop" variant="primary" size="lg">
                <span>Explore Collection</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>
          </div>

          <div className="grid grid-cols-3 items-center gap-2 sm:gap-4">
            {HERO_JACKETS.map((jacket) => (
              <Link
                key={jacket.id}
                href={jacket.href}
                aria-label={jacket.title}
                className="group flex flex-col items-center"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={jacket.frontSrc}
                    alt={jacket.title}
                    className="size-full object-contain object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Hero showcase"
      className="relative h-[165vh] w-full bg-page text-ink"
    >
      <style>{`
        @keyframes heroAccFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
      `}</style>

      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="sticky top-[72px] flex h-[calc(100svh-72px)] min-h-[540px] w-full items-start overflow-hidden bg-page md:min-h-0 md:items-center"
      >
        {/* Left copy & Shop CTA */}
        <div className="relative z-30 mx-auto w-full max-w-7xl px-5 pt-6 sm:px-8 sm:pt-8 md:pt-0">
          <div ref={headlineRef} className="max-w-md md:max-w-lg">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-accent uppercase sm:text-label-sm sm:tracking-[0.22em]">
              Atelier Autumn / Winter
            </p>
            <h1 className="mt-2.5 font-display text-[clamp(2.15rem,8vw,5.25rem)] leading-[0.95] font-bold tracking-[-0.04em] text-ink sm:mt-3">
              Tailored for every day
            </h1>
            <p className="mt-3 max-w-sm text-body text-muted sm:mt-4 sm:text-body-lg">
              Effortless outerwear and natural-fibre essentials cut to layer, move, and last.
            </p>
            <div className="mt-5 sm:mt-6">
              <ButtonLink href="/shop" variant="primary" size="md" className="sm:h-14 sm:px-8 sm:text-label-lg">
                <span>Explore Collection</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>
          </div>
        </div>

        {/* Frameless floating accessories that bob gently and shift with pointer */}
        {FLOATING_ACCESSORIES.map((acc, idx) => (
          <div
            key={acc.id}
            ref={(el) => {
              floatingWrapRefs.current[idx] = el;
            }}
            aria-hidden="true"
            className={`pointer-events-none absolute z-10 hidden sm:block ${acc.className}`}
          >
            <div
              ref={(el) => {
                floatingShiftRefs.current[idx] = el;
              }}
              className="transition-transform duration-200 ease-out"
            >
              <div
                style={{
                  animation: `heroAccFloat 4.2s ease-in-out ${acc.delay} infinite`,
                }}
                className="aspect-[4/5] w-20 overflow-hidden lg:w-24"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={acc.src}
                  alt={acc.label}
                  className="size-full object-contain object-center"
                />
              </div>
            </div>
          </div>
        ))}

        {/* Three frameless overlapping jackets -> spread row */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {HERO_JACKETS.map((jacket, idx) => (
            <div
              key={jacket.id}
              ref={(el) => {
                jacketRefs.current[idx] = el;
              }}
              data-hero-jacket={jacket.id}
              className={`absolute ${jacket.zIndex} will-change-transform`}
            >
              <div
                ref={(el) => {
                  jacketInnerRefs.current[idx] = el;
                }}
              >
                <Link
                  href={jacket.href}
                  aria-label={jacket.title}
                  className="pointer-events-auto group flex w-[clamp(132px,37vw,220px)] flex-col items-center md:w-[clamp(210px,26vw,355px)]"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={jacket.frontSrc}
                      alt={jacket.title}
                      className="size-full object-contain object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                    />
                  </div>
                </Link>
              </div>
            </div>
          ))}

          {HERO_EXTRAS.map((item, idx) => (
            <div
              key={item.id}
              ref={(el) => {
                extraRefs.current[idx] = el;
              }}
              style={{ opacity: 0, pointerEvents: "none" }}
              className="absolute z-10 hidden will-change-transform md:block"
            >
              <Link
                href={item.href}
                aria-label={item.title}
                tabIndex={-1}
                style={{ width: "clamp(210px, 26vw, 355px)" }}
                className="group flex flex-col items-center"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.frontSrc}
                    alt={item.title}
                    className="size-full object-contain object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  />
                </div>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}