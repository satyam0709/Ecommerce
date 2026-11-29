import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { useSiteSettings } from "@/lib/site-settings";
import { cn } from "@/lib/utils/cn";

/* "ShopBee" -> ["Shop", "Bee"], "Shop Bee" -> ["Shop", "Bee"] */
function splitName(name) {
  const text = String(name ?? "").trim();
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    const last = words.pop();
    return [words.join(" "), last, true];
  }
  const match = text.match(/^(.+?)([A-Z][a-z]+)$/);
  return match ? [match[1], match[2], false] : [text, "", false];
}

function Brand({ site }) {
  const [first, last, spaced] = splitName(site.name);
  return (
    <Link
      href="/"
      className="inline-flex flex-col items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-surface"
      aria-label={`${site.name} home`}
    >
      {site.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={site.logo} alt={`${site.name} logo`} className="h-14 w-auto object-contain" />
      ) : (
        <span className="font-display text-[2.75rem] leading-none font-semibold tracking-[-0.04em] text-ink sm:text-[3.25rem]">
          {first}
          {last ? (
            <span className="text-accent">
              {spaced ? " " : ""}
              {last}
            </span>
          ) : null}
        </span>
      )}
    </Link>
  );
}

/* Organic corner shapes, one per corner, drawn to match the reference. */
function Blob({ className, children, viewBox }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={viewBox}
      fill="currentColor"
      className={cn("pointer-events-none absolute", className)}
    >
      {children}
    </svg>
  );
}

export function AuthShell({
  title,
  description,
  showHeading = false,
  panelLabel = "Add to cart",
  children,
  footer,
}) {
  const site = useSiteSettings();
  return (
    <section className="relative overflow-hidden bg-page py-8 sm:py-12 lg:py-16">
      <Container>
        <div className="relative mx-auto grid max-w-6xl overflow-hidden rounded-[2rem] border border-line bg-surface shadow-[0_35px_90px_-55px_rgba(36,36,32,0.55)] lg:grid-cols-[1.05fr_1fr]">
          {/* Left: illustration panel */}
          <aside className="relative hidden min-h-[680px] flex-col overflow-hidden bg-page p-10 lg:flex">
            <Blob viewBox="0 0 220 260" className="-top-px -left-px w-56 text-olive/25">
              <path d="M0 0h220C150 20 90 70 50 140 25 185 10 225 0 260Z" />
            </Blob>

            <div className="relative z-10 pt-6 pl-6">
              <p className="flex items-center gap-4 text-label-md tracking-[0.2em] text-ink uppercase">
                <span className="h-px w-14 bg-ink/40" />
                {panelLabel}
              </p>
              <div className="mt-5 h-6 w-60 rounded-md bg-gradient-to-r from-accent via-olive/70 to-tan/50" />
            </div>

            <Image
              src="/auth-illustration.webp"
              alt="A woman shopping on her phone beside a hanging dress, payment card and shopping bag"
              width={735}
              height={780}
              priority
              className="relative z-10 mx-auto mt-auto h-auto w-full max-w-[470px] mix-blend-multiply"
            />

            {site.tagline ? (
              <p className="relative z-10 mt-2 max-w-xs text-body-sm text-muted">{site.tagline}</p>
            ) : null}
          </aside>

          {/* Right: form panel */}
          <div className="relative flex flex-col justify-center overflow-hidden bg-cream/40 p-6 sm:p-10 lg:p-14">
            <Blob viewBox="0 0 200 200" className="-top-px -right-px w-40 text-sand/80">
              <path d="M40 0h160v170C190 100 130 30 40 0Z" />
            </Blob>
            <Blob viewBox="0 0 200 200" className="-right-px -bottom-px w-48 text-olive/35">
              <path d="M200 30v170H0c70-10 150-60 200-170Z" />
            </Blob>

            <div className="relative z-10 mx-auto w-full max-w-lg">
              <div className="mb-8 text-center">
                <Brand site={site} />
                <h1 className={showHeading ? "mt-4 text-h3 font-medium tracking-tight text-ink" : "sr-only"}>
                  {title}
                </h1>
                {showHeading && description ? (
                  <p className="mx-auto mt-2 max-w-sm text-body-sm text-muted">{description}</p>
                ) : null}
              </div>

              {children}

              {footer ? (
                <div className="mt-6 text-center text-body text-ink">{footer}</div>
              ) : null}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}