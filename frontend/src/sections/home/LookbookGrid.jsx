"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, Camera } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Container } from "@/components/ui/Container";
import { LOOKBOOK_IMAGES } from "@/data/homeShowcase";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const LOOKBOOK_CAPTIONS = [
  "Soft ribbed textures layered for effortless morning rotation.",
  "Crisp indigo oxford tailoring built for sharp everyday lines.",
  "Structured oatmeal outerwear draped for transitional weather.",
  "Weather-ready denim layers tailored for nonstop movement.",
  "Double-cloth olive utility overshirt over breathable cotton.",
  "Considered leather and canvas carries made to age gracefully.",
];

const LOOKBOOK_SLIDES = LOOKBOOK_IMAGES.map((item, idx) => ({
  id: item.id,
  indexLabel: String(idx + 1).padStart(2, "0"),
  image: item.image,
  alt: item.alt,
  title: item.label,
  caption: LOOKBOOK_CAPTIONS[idx] || item.alt,
  href: item.href,
  fit: item.fit || "cover",
}));

function LookbookCard({ slide }) {
  const isContain = slide.fit === "contain";
  return (
    <Link
      href={slide.href}
      className="group flex w-[74vw] max-w-[380px] shrink-0 flex-col sm:w-[46vw] lg:w-[30vw]"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={slide.image}
          alt={slide.alt}
          loading="lazy"
          className={
            isContain
              ? "size-full object-contain object-center p-3 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
              : "size-full object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
          }
        />
        <span className="absolute top-3 left-3 rounded-full bg-charcoal/80 px-2.5 py-1 text-[11px] font-semibold tracking-[0.16em] text-cream backdrop-blur-xs">
          {slide.indexLabel}
        </span>
      </div>

      <div className="mt-3.5 flex items-start justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h3 className="truncate text-label-md font-semibold text-ink transition-colors group-hover:text-accent">
            {slide.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-body-sm text-muted">{slide.caption}</p>
        </div>
        <ArrowUpRight
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-muted transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
        />
      </div>
    </Link>
  );
}

export function LookbookGrid() {
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const trackRef = useRef(null);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const section = sectionRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!section || !stage || !track) return undefined;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const getDistance = () => Math.max(0, track.scrollWidth - stage.clientWidth);

      gsap.to(track, {
        x: () => -getDistance(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top 72px",
          end: "bottom bottom",
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });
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
      <section className="border-b border-line bg-page py-16 md:py-24">
        <Container>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="inline-flex items-center gap-2 text-label-sm font-semibold tracking-widest text-accent uppercase">
                <Camera aria-hidden="true" className="size-3.5" />
                <span>@loomandline</span>
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink md:text-4xl lg:text-[42px]">
                Styled by our community
              </h2>
            </div>
            <Link
              href="/shop"
              className="group inline-flex items-center gap-1.5 text-label-md font-semibold text-accent transition-colors hover:text-ink"
            >
              <span>Shop the lookbook</span>
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </Link>
          </div>
        </Container>

        <div className="mt-10 flex gap-6 overflow-x-auto px-6 pb-4 md:gap-8 md:px-12">
          {LOOKBOOK_SLIDES.map((slide) => (
            <LookbookCard key={slide.id} slide={slide} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Sideways-scrolling lookbook"
      className="relative h-[320vh] border-b border-line bg-page"
    >
      <div
        ref={stageRef}
        className="sticky top-[72px] flex h-[calc(100svh-72px)] flex-col justify-between overflow-hidden py-8 md:py-10"
      >
        <Container className="w-full shrink-0">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div>
              <p className="inline-flex items-center gap-2 text-label-sm font-semibold tracking-widest text-accent uppercase">
                <Camera aria-hidden="true" className="size-3.5" />
                <span>@loomandline</span>
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl md:text-4xl">
                Styled by our community
              </h2>
            </div>
            <Link
              href="/shop"
              className="group inline-flex items-center gap-1.5 text-label-md font-semibold text-accent transition-colors hover:text-ink"
            >
              <span>Shop the lookbook</span>
              <ArrowUpRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </Link>
          </div>
        </Container>

        <div className="my-auto flex w-full items-center overflow-visible">
          <div
            ref={trackRef}
            className="flex items-start gap-6 px-6 will-change-transform md:gap-8 md:px-12"
          >
            {LOOKBOOK_SLIDES.map((slide) => (
              <LookbookCard key={slide.id} slide={slide} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
