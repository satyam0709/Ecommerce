"use client";

import { motion } from "motion/react";
import { Container } from "@/components/ui/Container";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const PROMISES = [
  {
    number: "01",
    eyebrow: "Fabric Integrity",
    title: "Honest Materials",
    description:
      "We source long-staple combed cotton, breathable European linen, and extrafine merino from audited mills—chosen for how they drape and soften with every wash.",
  },
  {
    number: "02",
    eyebrow: "Small-Batch Tailoring",
    title: "Considered Craft",
    description:
      "Cut in limited studio runs with reinforced flat-felled seams, corozo and horn buttons, and pattern blocks tested across real movement so every piece holds its line.",
  },
  {
    number: "03",
    eyebrow: "Seamless Delivery",
    title: "Carefree Dispatch",
    description:
      "Complimentary express shipping across India above ₹999 in plastic-free garment wraps, backed by live tracking and effortless 7-day exchanges or returns.",
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.18 },
  },
};

const columnVariants = {
  hidden: { opacity: 0, y: 44 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
  },
};

export function StorePromises() {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <section aria-label="Store promises" className="border-b border-line bg-page py-16 md:py-24">
      <Container>
        <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-label-sm font-semibold tracking-widest text-accent uppercase">
              Our Commitments
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink md:text-4xl lg:text-[42px]">
              Built on Three Promises
            </h2>
          </div>
          <p className="max-w-md text-body text-muted">
            Every garment begins with traceable natural fibres, measured studio tailoring, and
            direct-to-door care designed for years of wear.
          </p>
        </div>

        <motion.div
          variants={reducedMotion ? undefined : containerVariants}
          initial={reducedMotion ? false : "hidden"}
          whileInView={reducedMotion ? undefined : "visible"}
          viewport={{ once: true, amount: 0.25 }}
          className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8"
        >
          {PROMISES.map((promise) => (
            <motion.div
              key={promise.number}
              variants={reducedMotion ? undefined : columnVariants}
              className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-7 shadow-xs transition-colors duration-300 hover:border-accent/50 lg:p-8"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-label-sm font-semibold tracking-[0.18em] text-accent uppercase">
                    {promise.eyebrow}
                  </span>
                  <span className="text-label-md font-bold text-highlight-surface tabular-nums">
                    {promise.number}
                  </span>
                </div>
                <h3 className="mt-5 text-h3 font-semibold text-ink">{promise.title}</h3>
                <p className="mt-3 text-body text-muted">{promise.description}</p>
              </div>
              <div aria-hidden="true" className="mt-6 h-[2px] w-10 rounded-full bg-accent/40" />
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </section>
  );
}
