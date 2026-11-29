"use client";
import { FileText } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { apiGet, errorMessage } from "@/lib/api";
export default function ContentPage() {
  const params = useParams();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        setLoading(true);
        setError("");
        try {
          const data = await apiGet(`/pages/${encodeURIComponent(slug)}`);
          if (cancelled) return;
          setPage(data);
          document.title = data.seo?.title || `${data.title} | Loom & Line`;
        } catch (cause) {
          if (!cancelled) setError(errorMessage(cause));
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);
  if (loading) {
    return (
      <Container className="py-16">
        <div
          className="mx-auto h-96 max-w-3xl animate-pulse rounded-lg border border-line bg-section"
          aria-busy="true"
        />
      </Container>
    );
  }
  if (!page || error) {
    return (
      <Container className="py-16">
        <EmptyState
          icon={<FileText aria-hidden="true" className="size-8" />}
          title="Page not found"
          description={error || "This page is not available."}
          action={<ButtonLink href="/">Back to home</ButtonLink>}
        />
      </Container>
    );
  }
  return (
    <div className="bg-page py-10 lg:py-16">
      <Container>
        <nav
          aria-label="Breadcrumb"
          className="mb-8 flex items-center gap-2 text-body-sm text-muted"
        >
          <Link href="/" className="hover:text-accent">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-ink">{page.title}</span>
        </nav>

        <article className="mx-auto max-w-3xl">
          <header className="border-b border-line pb-8">
            {page.type ? <Badge variant="outline">{page.type}</Badge> : null}
            <h1 className="mt-3 text-h1 font-medium tracking-tight">{page.title}</h1>
            {page.seo?.description ? (
              <p className="mt-4 text-body-lg text-muted">{page.seo.description}</p>
            ) : null}
          </header>

          <div
            className="prose-storefront mt-10 space-y-4 text-body-lg text-muted [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-4 [&_h1]:text-h2 [&_h1]:text-ink [&_h2]:text-h3 [&_h2]:text-ink [&_h3]:text-label-lg [&_h3]:text-ink [&_img]:rounded-md [&_li]:list-disc [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_strong]:text-ink"
            dangerouslySetInnerHTML={{ __html: page.content }}
          />

          <div className="mt-12 border-t border-line pt-6 text-body-sm text-muted">
            <Link href="/contact" className="text-accent underline underline-offset-4">
              Questions? Get in touch
            </Link>
          </div>
        </article>
      </Container>
    </div>
  );
}
