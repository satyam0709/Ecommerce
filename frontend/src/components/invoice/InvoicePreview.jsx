"use client";

import { ArrowLeft, Download, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { apiGet, errorMessage } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";

export function InvoicePreview({ endpoint, downloadEndpoint, backHref, fileName }) {
  const { toast } = useToast();
  const [html, setHtml] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void apiGet(endpoint, { raw: true })
      .then((blob) => blob.text())
      .then((content) => {
        if (active) setHtml(content);
      })
      .catch((cause) => {
        if (!active) return;
        const message = errorMessage(cause);
        setError(message);
        toast({ title: "Could not load invoice", description: message, variant: "error" });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpoint, toast]);

  const download = async () => {
    try {
      const pdf = await apiGet(downloadEndpoint, { raw: true });
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      toast({
        title: "Could not download invoice",
        description: errorMessage(cause),
        variant: "error",
      });
    }
  };

  return (
    <div className="min-h-dvh bg-page py-8 sm:py-10">
      <Container>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">
              <FileText aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-label-sm tracking-[0.16em] text-subtle uppercase">
                Loom &amp; Line
              </p>
              <h1 className="text-h2 font-medium tracking-tight">Invoice preview</h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={backHref} variant="secondary" size="sm">
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back
            </ButtonLink>
            <Button size="sm" onClick={() => void download()} disabled={loading || Boolean(error)}>
              <Download aria-hidden="true" className="size-4" />
              Download PDF
            </Button>
          </div>
        </div>
        {loading ? (
          <div className="flex min-h-[70vh] items-center justify-center rounded-xl border border-line bg-surface text-body text-muted">
            Preparing invoice…
          </div>
        ) : error ? (
          <div className="flex min-h-64 items-center justify-center rounded-xl border border-line bg-surface text-body text-muted">
            {error}
          </div>
        ) : (
          <iframe
            title="Invoice preview"
            srcDoc={html}
            sandbox=""
            className="h-[calc(100svh-12rem)] min-h-[480px] w-full rounded-xl border border-line bg-[#f0ede5] shadow-sm sm:min-h-[760px]"
          />
        )}
      </Container>
    </div>
  );
}
