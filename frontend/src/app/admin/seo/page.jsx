"use client";
import { ExternalLink, Search } from "lucide-react";
import Link from "next/link";
import { ResourceManager } from "@/components/admin/ResourceManager";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { API_BASE } from "@/lib/api";
const fields = [
  { section: "Redirect", name: "from", label: "From path", required: true, placeholder: "/old-page" },
  { section: "Redirect", name: "to", label: "To path", required: true, placeholder: "/new-page" },
  { section: "Redirect", name: "code", label: "Redirect code", kind: "number", placeholder: "301" },
  { section: "Redirect", name: "isActive", label: "Active", kind: "boolean" },
];
export default function AdminSeoPage() {
  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Search aria-hidden="true" className="size-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-h3">Search visibility</h2>
            <p className="max-w-2xl text-body text-muted">
              Redirects, sitemap, and robots are managed here. Page titles and meta descriptions are
              managed alongside each page under Settings → SEO.
            </p>
          </div>
        </div>
        <Link
          href="/admin/settings"
          className="inline-flex items-center gap-1.5 text-body-sm text-accent hover:underline"
        >
          Open SEO settings <ExternalLink aria-hidden="true" className="size-3.5" />
        </Link>
      </Card>

      <Card className="flex flex-wrap items-center gap-4">
        <div>
          <p className="text-label-sm uppercase tracking-[0.1em] text-muted">Generated files</p>
          <p className="text-body-sm text-subtle">
            Regenerated from active products, categories, and pages.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${API_BASE}/seo/sitemap.xml`} target="_blank" rel="noreferrer">
            <Badge variant="outline" className="gap-1.5">
              sitemap.xml <ExternalLink aria-hidden="true" className="size-3" />
            </Badge>
          </a>
          <a href={`${API_BASE}/seo/robots.txt`} target="_blank" rel="noreferrer">
            <Badge variant="outline" className="gap-1.5">
              robots.txt <ExternalLink aria-hidden="true" className="size-3" />
            </Badge>
          </a>
        </div>
      </Card>

      <ResourceManager
        endpoint="/redirects"
        title="Redirects"
        eyebrow="System / SEO"
        description="Send old URLs to their new destinations with permanent or temporary redirects."
        fields={fields}
        defaultValues={{ code: 301, isActive: true }}
        searchPlaceholder="Search redirects…"
      />
    </div>
  );
}
