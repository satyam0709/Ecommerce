"use client";
import { Leaf, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { motion } from "motion/react";
import { Container } from "@/components/ui/Container";

const values = [
  {
    icon: Leaf,
    title: "Quality Fabric",
    description:
      "Natural breathable weaves crafted for how they feel, drape, and last season after season.",
  },
  {
    icon: Truck,
    title: "Free Delivery over ₹999",
    description:
      "Complimentary express shipping across India on all orders above ₹999 with live tracking.",
  },
  {
    icon: PackageCheck,
    title: "7-Day Easy Returns",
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
  hidden: { opacity: 0, y: 16, filter: "blur(4px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring", duration: 0.55, bounce: 0 },
  },
};

export function ValuesStrip() {
  return (
    <section className="border-b border-line bg-page py-16 lg:py-20">
      <Container>
        <div className="mb-10 text-center">
          <p className="text-label-sm font-semibold tracking-[0.18em] text-accent uppercase">
            The Loom &amp; Line Promise
          </p>
          <h2 className="mt-2 text-h2 font-bold tracking-tight text-ink">Why Loom &amp; Line</h2>
        </div>
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6"
        >
          {values.map((value, index) => {
            const Icon = value.icon;
            const stepNumber = String(index + 1).padStart(2, "0");
            return (
              <motion.div
                key={value.title}
                variants={item}
                className="group rounded-2xl border border-line bg-surface p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-accent/35 hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent transition-colors duration-300 group-hover:bg-accent group-hover:text-on-accent">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="text-label-sm font-semibold tracking-[0.16em] text-subtle/80 tabular-nums">
                    {stepNumber}
                  </span>
                </div>
                <h3 className="mt-5 text-h3 font-semibold text-ink">{value.title}</h3>
                <p className="mt-2 text-body text-muted">{value.description}</p>
              </motion.div>
            );
          })}
        </motion.div>
      </Container>
    </section>
  );
}
