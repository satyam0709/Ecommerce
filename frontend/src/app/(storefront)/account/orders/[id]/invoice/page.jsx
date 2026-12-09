"use client";

import { useParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { InvoicePreview } from "@/components/invoice/InvoicePreview";
import { Container } from "@/components/ui/Container";
import { useAuth } from "@/lib/auth";

export default function CustomerInvoicePage() {
  const params = useParams();
  const router = useRouter();
  const { user, ready } = useAuth();
  const id = typeof params.id === "string" ? params.id : "";
  const orderId = encodeURIComponent(id);

  useEffect(() => {
    if (ready && !user) {
      router.replace(`/login?next=${encodeURIComponent(`/account/orders/${id}/invoice`)}`);
    }
  }, [id, ready, router, user]);

  if (!ready || !user) {
    return (
      <Container className="py-20 text-center text-body text-muted">Loading invoice…</Container>
    );
  }

  return (
    <InvoicePreview
      endpoint={`/orders/${orderId}/invoice`}
      downloadEndpoint={`/orders/${orderId}/invoice.pdf`}
      backHref={`/account/orders/${orderId}`}
      fileName={`invoice-${id}.pdf`}
    />
  );
}
