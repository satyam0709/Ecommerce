"use client";
import { Eye, Mail } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { apiList, errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/format";
const messageTypes = [
  { label: "All messages", value: "" },
  { label: "Verification", value: "verification" },
  { label: "Order confirmation", value: "order_confirmation" },
  { label: "Order status", value: "order_status" },
  { label: "Payment confirmation", value: "payment_confirmation" },
  { label: "Shipping", value: "shipping" },
  { label: "Cancellation", value: "cancellation" },
  { label: "Refund", value: "refund" },
  { label: "New order (admin)", value: "new_order_admin" },
];
function statusVariant(status) {
  if (status === "sent") {
    return "success";
  }
  if (status === "failed") {
    return "danger";
  }
  return "outline";
}
export default function AdminMessagesPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (type) {
        params.set("type", type);
      }
      const result = await apiList(`/notifications?${params.toString()}`);
      setRows(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      toast({
        title: "Could not load messages",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [type, page, toast]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customers"
        title="Messages"
        description="A read-only inbox of transactional email history sent to customers and administrators."
        actions={<Badge variant="outline">Read only</Badge>}
      />

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <Select
            aria-label="Message type"
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
          >
            {messageTypes.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <p className="text-body-sm text-muted">
            {total} message{total === 1 ? "" : "s"}
          </p>
        </div>

        {loading ? (
          <p className="p-6 text-body text-muted">Loading messages…</p>
        ) : rows.length === 0 ? (
          <EmptyState
            className="m-6"
            icon={<Mail aria-hidden="true" className="size-6" />}
            title="No messages found"
            description="Transactional emails sent by the store will be listed here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Subject</th>
                  <th className="px-4 py-3 font-medium">Recipient</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Channel</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Sent</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((message) => (
                  <tr key={message._id} className="border-t border-line hover:bg-accent-soft/40">
                    <td className="px-4 py-3">
                      <span className="block font-medium text-ink">
                        {message.subject || "(No subject)"}
                      </span>
                      {message.relatedTo ? (
                        <span className="block text-body-sm text-muted">{message.relatedTo}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-muted">{message.recipient ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{message.type ?? "—"}</td>
                    <td className="px-4 py-3 capitalize text-muted">
                      {message.channel ?? "email"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(message.status)}>{message.status ?? "—"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-muted">{shortDate(message.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelected(message)}
                        aria-label="View message"
                      >
                        <Eye aria-hidden="true" className="size-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line px-4 py-3">
          <p className="text-body-sm text-muted">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.subject || "Message"}
        description={
          selected ? `${selected.recipient ?? "—"} · ${shortDate(selected.createdAt)}` : undefined
        }
        footer={
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Close
          </Button>
        }
      >
        {selected ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{selected.type ?? "message"}</Badge>
              <Badge variant={statusVariant(selected.status)}>{selected.status ?? "—"}</Badge>
              <Badge variant="outline">{selected.channel ?? "email"}</Badge>
            </div>
            <p className="whitespace-pre-wrap text-body text-muted">
              {selected.body || "No message body recorded."}
            </p>
            {selected.error ? <p className="text-body-sm text-danger">{selected.error}</p> : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
