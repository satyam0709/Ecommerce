"use client";

import { ArrowUpRight, Camera } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { LOOKBOOK_IMAGES } from "@/data/homeShowcase";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const EASE = [0.22, 1, 0.36, 1];

export function LookbookGrid() {
  const reducedMotion = usePrefersReducedMotion();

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

        <div className="mt-10 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
          {LOOKBOOK_IMAGES.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: reducedMotion ? 0 : 0.5,
                delay: reducedMotion ? 0 : idx * 0.05,
                ease: EASE,
              }}
            >
              <Link
                href={item.href}
                className="group relative block aspect-square overflow-hidden rounded-2xl border border-line bg-section"
              >
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  sizes="(min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw"
                  className="object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-charcoal/80 via-charcoal/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-1 text-label-sm font-semibold text-white opacity-0 transition-all duration-300 translate-y-2 group-hover:translate-y-0 group-hover:opacity-100">
                  <span className="truncate">{item.label}</span>
                  <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </Container>
    </section>
  );
}
