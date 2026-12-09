"use client";

import { useParams } from "next/navigation";
import { InvoicePreview } from "@/components/invoice/InvoicePreview";

export default function AdminInvoicePreviewPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";
  const invoiceId = encodeURIComponent(id);

  return (
    <InvoicePreview
      endpoint={`/invoices/${invoiceId}`}
      downloadEndpoint={`/invoices/${invoiceId}.pdf`}
      backHref="/admin/invoices"
      fileName={`invoice-${id}.pdf`}
    />
  );
}
