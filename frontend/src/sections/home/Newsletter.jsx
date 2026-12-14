"use client";
import { useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/Input";
export function Newsletter() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email) return;
    setSubscribed(true);
  };
  return (
    <section className="border-b border-line bg-accent-soft py-16 lg:py-20">
      <Container className="max-w-3xl text-center">
        <span className="inline-flex items-center rounded-full bg-accent px-3.5 py-1 text-[11px] font-semibold tracking-[0.18em] text-on-accent uppercase">
          The Journal &amp; Private Drops
        </span>
        <h2 className="mt-4 text-h2 font-bold tracking-tight text-ink">
          Stay informed on seasonal drops
        </h2>
        <p className="mt-3 text-body-lg text-muted">
          Subscribe for early access to limited edition pieces, fabric guides, and exclusive private
          sales.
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
          <form
            onSubmit={handleSubmit}
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center"
          >
            <Input
              type="email"
              required
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="border-line-strong bg-surface text-ink sm:w-80"
            />
            <Button type="submit" className="group h-12 px-7">
              <span>Subscribe</span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform group-hover:translate-x-1"
              />
            </Button>
          </form>
        )}
        <p className="mt-4 text-body-sm text-muted">
          Zero spam. You can unsubscribe anytime with one click.
        </p>
      </Container>
    </section>
  );
}
