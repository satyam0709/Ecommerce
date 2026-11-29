import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center">
      <Container className="py-24">
        <p className="text-label-sm uppercase tracking-[0.18em] text-muted">404</p>
        <h1 className="mt-4 max-w-2xl text-h1">This page has moved out of rotation.</h1>
        <p className="mt-4 max-w-xl text-body-lg text-muted">
          The address may be incorrect, or the page has not been built yet. Return to the storefront
          to continue browsing.
        </p>
        <ButtonLink href="/" className="mt-8">
          Back to home
        </ButtonLink>
      </Container>
    </main>
  );
}
