"use client";
import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";

const principles = [
  {
    number: "01",
    title: "Materials",
    description: "Natural fibers, substantial hand-feel, and finishes that improve with time.",
  },
  {
    number: "02",
    title: "Fit",
    description: "Relaxed where it matters, structured where it counts, consistent across sizes.",
  },
  {
    number: "03",
    title: "Longevity",
    description: "Fewer, better pieces made to be worn often rather than replaced each season.",
  },
];

const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const rise = {
  hidden: { opacity: 0, y: 18, filter: "blur(4px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring", duration: 0.6, bounce: 0 },
  },
};

export function EditorialSplit() {
  return (
    <section className="border-b border-line bg-section">
      <Container className="grid gap-12 py-section lg:grid-cols-2 lg:items-center lg:gap-20">
        <motion.div
          variants={rise}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="space-y-6"
        >
          <p className="text-label-sm tracking-[0.18em] text-ink/60 uppercase">Our approach</p>
          <h2 className="max-w-lg text-h1 font-medium">A quieter approach to getting dressed.</h2>
          <p className="max-w-lg text-body-lg text-ink/75">
            Loom &amp; Line is built around the pieces you reach for without thinking. The palette
            stays grounded, the shapes stay useful, and the details do the work quietly.
          </p>

          <div className="relative mt-8 aspect-16/9 w-full max-w-lg overflow-hidden rounded-xl border border-line shadow-md">
            <Image
              src="/images/products/women/pexels-maghfira-deandra-44055986-7417471.jpg"
              alt="Editorial atelier and craftsmanship"
              fill
              sizes="(min-width: 1024px) 500px, 100vw"
              className="object-cover object-center transition-transform duration-700 hover:scale-105"
            />
          </div>

          <div className="pt-2">
            <ButtonLink href="/about" variant="tertiary" size="lg">
              Read our story
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </div>
        </motion.div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="grid gap-4"
        >
          {principles.map((principle) => (
            <motion.div key={principle.number} variants={rise}>
              <Card
                interactive
                className="group flex items-start gap-5 border border-line/90 bg-surface/90 backdrop-blur-sm"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent/20 bg-accent-soft text-label-sm font-bold tracking-wider text-accent transition-colors duration-300 group-hover:bg-accent group-hover:text-on-accent">
                  {principle.number}
                </span>
                <div className="space-y-1.5">
                  <h3 className="text-h3 font-medium text-ink transition-colors group-hover:text-accent">
                    {principle.title}
                  </h3>
                  <p className="text-body leading-relaxed text-muted">{principle.description}</p>
                </div>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </Container>
    </section>
  );
}
