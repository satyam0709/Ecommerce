"use client";
import { Leaf, Ruler, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/utils/cn";

const values = [
  {
    icon: Leaf,
    title: "Considered materials",
    description:
      "Fabric choices are made for how they feel, wear, and age rather than for a single season.",
  },
  {
    icon: Ruler,
    title: "Honest fits",
    description:
      "Clear measurements and consistent sizing across the range, with no guesswork between styles.",
  },
  {
    icon: Sparkles,
    title: "Built for repeat wear",
    description:
      "Quiet details and durable construction, designed to stay in the rotation for years.",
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
    <section className="border-b border-line">
      <Container>
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="grid md:grid-cols-3"
        >
          {values.map((value, index) => {
            const Icon = value.icon;
            return (
              <motion.div
                key={value.title}
                variants={item}
                className={cn(
                  "py-10 md:px-8",
                  index > 0 && "border-t border-line md:border-t-0 md:border-l",
                  index === 0 && "md:pl-0",
                  index === values.length - 1 && "md:pr-0",
                )}
              >
                <Icon aria-hidden="true" className="size-5 text-accent" />
                <h2 className="mt-4 text-h3">{value.title}</h2>
                <p className="mt-2 max-w-sm text-body text-muted">{value.description}</p>
              </motion.div>
            );
          })}
        </motion.div>
      </Container>
    </section>
  );
}
