"use client";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
export default function ErrorPage({ reset }) {
  return (
    <main className="flex min-h-dvh items-center">
      <Container className="py-24">
        <p className="text-label-sm uppercase tracking-[0.18em] text-muted">Something went wrong</p>
        <h1 className="mt-4 max-w-2xl text-h1">We could not load this page.</h1>
        <p className="mt-4 max-w-xl text-body-lg text-muted">
          Try the request again. If the problem continues, return to the home page and browse from
          there.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <ButtonLink href="/" variant="tertiary">
            Back to home
          </ButtonLink>
        </div>
      </Container>
    </main>
  );
}
