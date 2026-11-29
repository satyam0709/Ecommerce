"use client";
import { CreditCard, RefreshCw, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, fieldStyles } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiList, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { money, shortDate, titleCase } from "@/lib/format";
const tableHead = "px-4 py-3 font-medium";
const tableCell = "px-4 py-3 align-top";
function isGatewayArray(value) {
  return (
    Array.isArray(value) &&
    value.every((item) => item !== null && typeof item === "object" && "provider" in item)
  );
}
function isTransactionArray(value) {
  return (
    Array.isArray(value) &&
    value.every((item) => item !== null && typeof item === "object" && !Array.isArray(item))
  );
}
function normalizeGateway(value, provider) {
  const raw = value && typeof value === "object" ? value : {};
  return {
    provider,
    enabled: Boolean(raw.enabled),
    mode: raw.mode === "live" ? "live" : "test",
    apiKey: String(raw.apiKey ?? ""),
    apiSecret: String(raw.apiSecret ?? ""),
    webhookSecret: String(raw.webhookSecret ?? ""),
    displayName: String(raw.displayName ?? ""),
    instructions: String(raw.instructions ?? ""),
    displayOrder: Number(raw.displayOrder ?? 0),
  };
}
function orderLabel(order) {
  if (typeof order === "string") {
    return { id: order, label: order.slice(0, 8), customer: "" };
  }
  const customer = order?.customer;
  const customerText =
    typeof customer === "string" ? customer : (customer?.name ?? customer?.email ?? "");
  return {
    id: String(order?._id ?? ""),
    label: order?.orderNumber || String(order?._id ?? "").slice(0, 8) || "Order",
    customer: customerText,
  };
}
function statusVariant(status) {
  if (/captured|paid|processed/.test(status)) {
    return "success";
  }
  if (/failed|refunded/.test(status)) {
    return "danger";
  }
  if (/pending|created|authorized/.test(status)) {
    return "warning";
  }
  return "outline";
}
export default function AdminPaymentsPage() {
  const { toast } = useToast();
  const [gateways, setGateways] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [transactions, setTransactions] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [providerFilter, setProviderFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [savingProvider, setSavingProvider] = useState("");
  const [loadingGateways, setLoadingGateways] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("Refund requested");
  const [refunding, setRefunding] = useState(false);
  const loadGateways = useCallback(async () => {
    await Promise.resolve();
    setLoadingGateways(true);
    try {
      const result = await apiGet("/payments/gateways");
      const list = isGatewayArray(result) ? result : [];
      setGateways(list);
      const nextDrafts = {};
      for (const gateway of list) {
        nextDrafts[gateway.provider] = normalizeGateway(gateway, gateway.provider);
      }
      setDrafts(nextDrafts);
    } catch (error) {
      toast({
        title: "Could not load gateways",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoadingGateways(false);
    }
  }, [toast]);
  const loadTransactions = useCallback(async () => {
    await Promise.resolve();
    setLoadingTransactions(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (statusFilter !== "all") {
        params.set("status", statusFilter);
      }
      if (providerFilter !== "all") {
        params.set("provider", providerFilter);
      }
      if (from) {
        params.set("from", from);
      }
      if (to) {
        params.set("to", to);
      }
      const result = await apiList(`/payments/transactions?${params.toString()}`);
      setTransactions(isTransactionArray(result.items) ? result.items : []);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      toast({
        title: "Could not load transactions",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoadingTransactions(false);
    }
  }, [page, statusFilter, providerFilter, from, to, toast]);
  useEffect(() => {
    queueMicrotask(() => void loadGateways());
  }, [loadGateways]);
  useEffect(() => {
    queueMicrotask(() => void loadTransactions());
  }, [loadTransactions]);
  const updateDraft = (provider, patch) => {
    setDrafts((current) => ({
      ...current,
      [provider]: { ...(current[provider] ?? normalizeGateway(undefined, provider)), ...patch },
    }));
  };
  const saveGateway = async (provider) => {
    const draft = drafts[provider];
    if (!draft) {
      return;
    }
    setSavingProvider(provider);
    try {
      await apiPatch(`/payments/gateways/${encodeURIComponent(provider)}`, {
        enabled: draft.enabled,
        mode: draft.mode,
        apiKey: draft.apiKey,
        apiSecret: draft.apiSecret,
        webhookSecret: draft.webhookSecret,
        displayName: draft.displayName,
        instructions: draft.instructions,
        displayOrder: draft.displayOrder,
      });
      toast({ title: `${draft.displayName || titleCase(provider)} saved`, variant: "success" });
      await loadGateways();
    } catch (error) {
      toast({ title: "Save failed", description: errorMessage(error), variant: "error" });
    } finally {
      setSavingProvider("");
    }
  };
  const openRefund = (transaction) => {
    const info = orderLabel(transaction.orderId);
    if (!info.id) {
      toast({
        title: "Order reference missing",
        description: "This transaction cannot be refunded.",
        variant: "error",
      });
      return;
    }
    setRefundTarget({ orderId: info.id, label: info.label, amount: transaction.amount });
    setRefundAmount(transaction.amount ? String(transaction.amount) : "");
    setRefundReason("Refund requested");
  };
  const submitRefund = async () => {
    if (!refundTarget) {
      return;
    }
    setRefunding(true);
    try {
      const amount = Number(refundAmount);
      await apiPost("/payments/refund", {
        orderId: refundTarget.orderId,
        ...(refundAmount && Number.isFinite(amount) && amount > 0 ? { amount } : {}),
        reason: refundReason,
      });
      toast({ title: "Refund recorded", variant: "success" });
      setRefundTarget(null);
      await loadTransactions();
    } catch (error) {
      toast({ title: "Refund failed", description: errorMessage(error), variant: "error" });
    } finally {
      setRefunding(false);
    }
  };
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="System"
        title="Payments"
        description="Configure payment gateways, review transactions, and issue refunds."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadGateways();
              void loadTransactions();
            }}
          >
            <RefreshCw aria-hidden="true" className="size-4" /> Refresh
          </Button>
        }
      />

      <section className="space-y-4">
        <div>
          <h2 className="text-h3">Gateways</h2>
          <p className="text-body-sm text-muted">
            Enable providers, switch modes, and store credentials.
          </p>
        </div>
        {loadingGateways ? (
          <Card className="py-10 text-center text-body text-muted">Loading gateways…</Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {gateways.map((gateway) => {
              const draft = drafts[gateway.provider] ?? normalizeGateway(gateway, gateway.provider);
              const label = draft.displayName || titleCase(gateway.provider);
              return (
                <Card key={gateway.provider} className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
                        <CreditCard aria-hidden="true" className="size-5" />
                      </span>
                      <div>
                        <h3 className="text-h3">{label}</h3>
                        <p className="text-body-sm text-subtle">{gateway.provider}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={draft.enabled}
                        onCheckedChange={(checked) =>
                          updateDraft(gateway.provider, { enabled: checked })
                        }
                        label={`Enable ${label}`}
                      />
                      <Badge variant={draft.enabled ? "success" : "outline"}>
                        {draft.enabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        className="block text-label-md text-ink"
                        htmlFor={`mode-${gateway.provider}`}
                      >
                        Mode
                      </label>
                      <Select
                        id={`mode-${gateway.provider}`}
                        value={draft.mode}
                        onChange={(event) =>
                          updateDraft(gateway.provider, {
                            mode: event.target.value === "live" ? "live" : "test",
                          })
                        }
                      >
                        <option value="test">Test</option>
                        <option value="live">Live</option>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <label
                        className="block text-label-md text-ink"
                        htmlFor={`display-${gateway.provider}`}
                      >
                        Display name
                      </label>
                      <Input
                        id={`display-${gateway.provider}`}
                        value={draft.displayName}
                        placeholder={titleCase(gateway.provider)}
                        onChange={(event) =>
                          updateDraft(gateway.provider, { displayName: event.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        className="block text-label-md text-ink"
                        htmlFor={`apiKey-${gateway.provider}`}
                      >
                        API key / client ID
                      </label>
                      <Input
                        id={`apiKey-${gateway.provider}`}
                        value={draft.apiKey}
                        onChange={(event) =>
                          updateDraft(gateway.provider, { apiKey: event.target.value })
                        }
                        placeholder="Optional"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        className="block text-label-md text-ink"
                        htmlFor={`apiSecret-${gateway.provider}`}
                      >
                        API secret
                      </label>
                      <Input
                        id={`apiSecret-${gateway.provider}`}
                        type="password"
                        value={draft.apiSecret}
                        onChange={(event) =>
                          updateDraft(gateway.provider, { apiSecret: event.target.value })
                        }
                        placeholder="••••••••"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        className="block text-label-md text-ink"
                        htmlFor={`webhook-${gateway.provider}`}
                      >
                        Webhook secret
                      </label>
                      <Input
                        id={`webhook-${gateway.provider}`}
                        type="password"
                        value={draft.webhookSecret}
                        onChange={(event) =>
                          updateDraft(gateway.provider, { webhookSecret: event.target.value })
                        }
                        placeholder="••••••••"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        className="block text-label-md text-ink"
                        htmlFor={`order-${gateway.provider}`}
                      >
                        Display order
                      </label>
                      <Input
                        id={`order-${gateway.provider}`}
                        type="number"
                        value={String(draft.displayOrder)}
                        onChange={(event) =>
                          updateDraft(gateway.provider, {
                            displayOrder: Number(event.target.value) || 0,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        className="block text-label-md text-ink"
                        htmlFor={`instructions-${gateway.provider}`}
                      >
                        Customer instructions
                      </label>
                      <Textarea
                        id={`instructions-${gateway.provider}`}
                        rows={3}
                        value={draft.instructions}
                        onChange={(event) =>
                          updateDraft(gateway.provider, { instructions: event.target.value })
                        }
                        placeholder="Shown at checkout when this gateway is selected"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={savingProvider === gateway.provider}
                      onClick={() => void saveGateway(gateway.provider)}
                    >
                      {savingProvider === gateway.provider ? "Saving…" : "Save gateway"}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-h3">Transactions</h2>
            <p className="text-body-sm text-muted">
              {total} payment record{total === 1 ? "" : "s"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="w-40"
            >
              <option value="all">All statuses</option>
              {["captured", "authorized", "pending", "failed", "refunded", "created"].map(
                (status) => (
                  <option key={status} value={status}>
                    {titleCase(status)}
                  </option>
                ),
              )}
            </Select>
            <Select
              aria-label="Filter by provider"
              value={providerFilter}
              onChange={(event) => {
                setProviderFilter(event.target.value);
                setPage(1);
              }}
              className="w-40"
            >
              <option value="all">All providers</option>
              {[...new Set(gateways.map((gateway) => gateway.provider))].map((provider) => (
                <option key={provider} value={provider}>
                  {titleCase(provider)}
                </option>
              ))}
            </Select>
            <Input
              aria-label="From date"
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
              className="w-40"
            />
            <Input
              aria-label="To date"
              type="date"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
              className="w-40"
            />
          </div>
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className={tableHead}>Order</th>
                  <th className={tableHead}>Provider</th>
                  <th className={tableHead}>Amount</th>
                  <th className={tableHead}>Status</th>
                  <th className={tableHead}>Mode</th>
                  <th className={tableHead}>Date</th>
                  <th className={`${tableHead} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loadingTransactions ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted">
                      Loading transactions…
                    </td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted">
                      No transactions found.
                    </td>
                  </tr>
                ) : (
                  transactions.map((transaction, index) => {
                    const info = orderLabel(transaction.orderId);
                    const status = transaction.status ?? "unknown";
                    return (
                      <tr
                        key={String(transaction._id ?? index)}
                        className="border-t border-line hover:bg-accent-soft/40"
                      >
                        <td className={tableCell}>
                          <p className="font-medium">{info.label}</p>
                          <p className="text-body-sm text-subtle">
                            {info.customer || transaction.providerPaymentId || "—"}
                          </p>
                        </td>
                        <td className={tableCell}>{titleCase(transaction.provider ?? "—")}</td>
                        <td className={tableCell}>{money(transaction.amount ?? 0)}</td>
                        <td className={tableCell}>
                          <Badge variant={statusVariant(status)}>{titleCase(status)}</Badge>
                        </td>
                        <td className={`${tableCell} text-muted`}>
                          {titleCase(transaction.mode ?? "—")}
                        </td>
                        <td className={`${tableCell} text-muted`}>
                          {shortDate(transaction.createdAt)}
                        </td>
                        <td className={`${tableCell} text-right`}>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={!info.id || status === "refunded"}
                            onClick={() => openRefund(transaction)}
                            aria-label={`Refund ${info.label}`}
                          >
                            <RotateCcw aria-hidden="true" className="size-4" /> Refund
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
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
      </section>

      <Modal
        open={refundTarget !== null}
        onClose={() => setRefundTarget(null)}
        title={`Refund ${refundTarget?.label ?? "order"}`}
        description="Record a refund against this order. The amount defaults to the transaction total."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={refunding} onClick={() => void submitRefund()}>
              {refunding ? "Processing…" : "Confirm refund"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="refund-amount" className="block text-label-md text-ink">
              Amount
            </label>
            <Input
              id="refund-amount"
              type="number"
              min="1"
              step="0.01"
              value={refundAmount}
              onChange={(event) => setRefundAmount(event.target.value)}
              placeholder="Leave blank for full amount"
              className={fieldStyles}
            />
            {refundTarget?.amount ? (
              <p className="text-body-sm text-subtle">
                Transaction total: {money(refundTarget.amount)}
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="refund-reason" className="block text-label-md text-ink">
              Reason
            </label>
            <Textarea
              id="refund-reason"
              rows={3}
              value={refundReason}
              onChange={(event) => setRefundReason(event.target.value)}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
