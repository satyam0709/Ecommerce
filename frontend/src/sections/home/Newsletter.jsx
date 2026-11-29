"use client";
import { useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Container } from "@/components/ui/Container";
export function Newsletter() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email) return;
    setSubscribed(true);
  };
  return (
    <section className="border-b border-line bg-section py-16 lg:py-20">
      <Container className="max-w-3xl text-center">
        <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
          The Journal &amp; Releases / Section 8.1
        </p>
        <h2 className="mt-3 text-h2 font-medium tracking-tight">Stay informed on seasonal drops</h2>
        <p className="mt-3 text-body-lg text-muted">
          Subscribe for early access to limited edition pieces, fabric guides, and exclusive private
          sales.
        </p>

        {subscribed ? (
          <div className="mt-8 flex items-center justify-center gap-2 rounded-lg border border-line bg-page p-4 text-ink">
            <CheckCircle2 className="size-5 text-accent" />
            <span className="text-body font-medium">
              Thank you for joining. Check your inbox for welcome privilege codes.
            </span>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center"
          >
            <input
              type="email"
              required
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-md border border-line bg-page px-4 text-body text-ink placeholder:text-subtle focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent sm:w-80"
            />
            <button
              type="submit"
              className="flex h-11 items-center justify-center gap-2 rounded-md bg-inverse px-6 text-label-md font-medium text-on-inverse transition-transform duration-200 hover:opacity-90 active:scale-98"
            >
              <span>Subscribe</span>
              <ArrowRight className="size-4" />
            </button>
          </form>
        )}
        <p className="mt-4 text-body-sm text-subtle">
          Zero spam. You can unsubscribe anytime with one click.
        </p>
      </Container>
    </section>
  );
}
