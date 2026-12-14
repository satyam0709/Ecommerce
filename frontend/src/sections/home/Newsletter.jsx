"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import BlurText from "@/components/BlurText";
import CurvedInput from "@/components/CurvedInput";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
export function Newsletter() {
  const reducedMotion = usePrefersReducedMotion();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const handleSubmit = (e) => {
    const submittedEmail = typeof e === "string" ? e : email;
    e?.preventDefault?.();
    if (!submittedEmail) return;
    setEmail(submittedEmail);
    setSubscribed(true);
  };
  return (
    <section className="border-b border-line bg-accent-soft py-16 md:py-24">
      <Container className="max-w-3xl text-center">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: reducedMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="inline-flex items-center rounded-full bg-accent px-3.5 py-1 text-[11px] font-semibold tracking-widest text-on-accent uppercase">
            The Journal &amp; Private Drops
          </span>
          <h2 className="mt-4">
            <BlurText
              as="span"
              text="Stay informed on seasonal drops"
              className="font-display text-3xl font-bold tracking-tight text-ink md:text-4xl lg:text-[42px]"
              animateBy="words"
              direction="top"
              delay={220}
              stepDuration={0.35}
              trigger="view"
            />
          </h2>
          <p className="mt-3 text-body-lg text-muted">
            Subscribe for early access to limited edition pieces, fabric guides, and exclusive
            private sales.
          </p>

          {subscribed ? (
            <Card
              variant="muted"
              padding="sm"
              className="mt-8 flex items-center justify-center gap-2 border border-line bg-surface text-ink"
            >
              <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-accent" />
              <span className="text-body font-medium">
                Thank you for joining. Check your inbox for welcome privilege codes.
              </span>
            </Card>
          ) : (
            <div className="mx-auto mt-8 w-full max-w-[560px]">
              <CurvedInput
                type="email"
                required
                name="email"
                ariaLabel="Email address"
                autoComplete="email"
                placeholder="Enter your email address"
                buttonText="Subscribe"
                value={email}
                onChange={setEmail}
                onSubmit={handleSubmit}
                width="100%"
                height={64}
                bend={18}
                cornerRadius={32}
                fontSize={13}
                showIcon={false}
                backgroundColor="#FFFFFF"
                textColor="#1F1B18"
                placeholderColor="#8A7C70"
                borderColor="#E8C9A8"
                buttonColor="#B5472B"
                buttonTextColor="#FFFFFF"
              />
            </div>
          )}
          <p className="mt-4 text-body-sm text-muted">
            Zero spam. You can unsubscribe anytime with one click.
          </p>
        </motion.div>
      </Container>
    </section>
  );
}
