"use client";

import { Download, Eye, FileText, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { apiGet, apiList, errorMessage } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { money, shortDate } from "@/lib/format";

export default function AdminInvoicesPage() {
  const { toast } = useToast();
  const [invoices, setInvoices] = useState([]);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState("");

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (query) params.set("search", query);
      const result = await apiList(`/invoices?${params.toString()}`);
      setInvoices(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (cause) {
      toast({
        title: "Could not load invoices",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [page, query, toast]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const download = async (invoice) => {
    setDownloading(invoice._id);
    try {
      const pdf = await apiGet(`/invoices/${encodeURIComponent(invoice._id)}.pdf`, { raw: true });
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoice.invoiceNumber}.pdf`;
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
    } finally {
      setDownloading("");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Sales records</p>
          <h1 className="mt-2 flex items-center gap-3 text-h1 font-medium tracking-tight">
            <FileText aria-hidden="true" className="size-7 text-accent" />
            Invoices
          </h1>
          <p className="mt-2 text-body text-muted">
            Issued invoices with order, customer, and payment details.
          </p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setQuery(search.trim());
          }}
          className="flex w-full max-w-md gap-2"
        >
          <label htmlFor="invoice-search" className="sr-only">
            Search invoices
          </label>
          <Input
            id="invoice-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search invoice, order, or customer"
          />
          <Button type="submit" variant="secondary" aria-label="Search">
            <Search aria-hidden="true" className="size-4" />
          </Button>
        </form>
      </div>

      <Card padding="none" className="overflow-hidden">
        {loading ? (
          <p className="p-6 text-body text-muted">Loading invoices…</p>
        ) : invoices.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Issued</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice._id} className="border-t border-line hover:bg-accent-soft/30">
                    <td className="px-4 py-3 font-semibold text-ink">{invoice.invoiceNumber}</td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders?orderId=${encodeURIComponent(invoice.orderId)}`}
                        className="font-medium text-accent underline-offset-4 hover:underline"
                      >
                        {invoice.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block font-medium text-ink">{invoice.customer?.name}</span>
                      <span className="block text-body-sm text-muted">
                        {invoice.customer?.email}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted">{shortDate(invoice.issuedAt)}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">
                      {money(invoice.total, invoice.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={invoice.paymentStatus === "paid" ? "success" : "outline"}>
                        {invoice.paymentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/admin/invoices/${encodeURIComponent(invoice._id)}`}
                          aria-label={`Preview invoice ${invoice.invoiceNumber}`}
                          className="inline-flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          <Eye aria-hidden="true" className="size-4" />
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={downloading === invoice._id}
                          onClick={() => void download(invoice)}
                          aria-label={`Download invoice ${invoice.invoiceNumber}`}
                        >
                          <Download aria-hidden="true" className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            className="m-6"
            icon={<FileText aria-hidden="true" className="size-8" />}
            title="No invoices found"
            description={
              query
                ? "Try a different search term."
                : "Invoices will appear here when orders are placed."
            }
          />
        )}
        <div className="flex items-center justify-between border-t border-line px-4 py-3">
          <p className="text-body-sm text-muted">
            {total} invoice{total === 1 ? "" : "s"} · Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
