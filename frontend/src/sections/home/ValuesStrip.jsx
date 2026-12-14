"use client";
import { Leaf, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { motion } from "motion/react";
import { Container } from "@/components/ui/Container";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const values = [
  {
    icon: Leaf,
    title: "Quality Fabric",
    description:
      "Natural breathable weaves crafted for how they feel, drape, and last season after season.",
  },
  {
    icon: Truck,
    title: "Free Delivery",
    description:
      "Complimentary express shipping across India on all orders above ₹999 with live tracking.",
  },
  {
    icon: PackageCheck,
    title: "Easy Returns",
    description:
      "Hassle-free exchanges and pickups within 7 days if the fit or style isn’t quite right.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Payments",
    description:
      "100% encrypted checkout supporting UPI, cards, net banking, and cash on delivery.",
  },
];

const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const item = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.55, bounce: 0 },
  },
};

export function ValuesStrip() {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <section className="border-b border-white/10 bg-[#1F1B18] py-16 text-[#FBF6EF] md:py-24">
      <Container>
        <div className="mb-12 text-center">
          <p className="text-label-sm font-semibold tracking-widest text-highlight-surface uppercase">
            The Loom &amp; Line Promise
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#FBF6EF] md:text-4xl lg:text-[42px]">
            Why Loom &amp; Line
          </h2>
        </div>

        <motion.div
          variants={reducedMotion ? undefined : stagger}
          initial={reducedMotion ? false : "hidden"}
          whileInView={reducedMotion ? undefined : "visible"}
          viewport={{ once: true, amount: 0.2 }}
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6"
        >
          {values.map((value, index) => {
            const Icon = value.icon;
            const stepNumber = String(index + 1).padStart(2, "0");
            return (
              <motion.div
                key={value.title}
                variants={reducedMotion ? undefined : item}
                className="group rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-accent/60 hover:bg-white/[0.07]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex size-12 items-center justify-center rounded-full bg-accent/20 text-highlight-surface transition-colors duration-300 group-hover:bg-accent group-hover:text-white">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="text-label-sm font-semibold tracking-[0.16em] text-[#FBF6EF]/45 tabular-nums">
                    {stepNumber}
                  </span>
                </div>
                <h3 className="mt-5 text-h3 font-semibold text-[#FBF6EF]">{value.title}</h3>
                <p className="mt-2 text-body text-[#FBF6EF]/75">{value.description}</p>
              </motion.div>
            );
          })}
        </motion.div>
      </Container>
    </section>
  );
}
