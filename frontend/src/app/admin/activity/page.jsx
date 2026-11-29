"use client";
import { Activity as ActivityIcon, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { apiList, errorMessage } from "@/lib/api";
import { shortDate, titleCase } from "@/lib/format";
const MODULES = [
  "dashboard",
  "products",
  "categories",
  "brands",
  "inventory",
  "sizeCharts",
  "orders",
  "returns",
  "coupons",
  "customers",
  "reviews",
  "banners",
  "pages",
  "newsletter",
  "reports",
  "taxes",
  "seo",
  "payments",
  "shipping",
  "settings",
  "roles",
  "activity",
  "notifications",
];
const ACTIONS = [
  "create",
  "update",
  "delete",
  "view",
  "export",
  "refund",
  "return-update",
  "shipping",
  "login",
];
const tableHead = "px-4 py-3 font-medium";
const tableCell = "px-4 py-3 align-top";
function detailText(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (typeof value === "string") {
    return value;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
function isActivityArray(value) {
  return (
    Array.isArray(value) &&
    value.every((item) => item !== null && typeof item === "object" && !Array.isArray(item))
  );
}
export default function AdminActivityPage() {
  const { toast } = useToast();
  const [entries, setEntries] = useState([]);
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (moduleFilter !== "all") {
        params.set("module", moduleFilter);
      }
      if (actionFilter !== "all") {
        params.set("action", actionFilter);
      }
      if (from) {
        params.set("from", from);
      }
      if (to) {
        params.set("to", to);
      }
      const result = await apiList(`/activity?${params.toString()}`);
      setEntries(isActivityArray(result.items) ? result.items : []);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      toast({
        title: "Could not load activity",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [page, moduleFilter, actionFilter, from, to, toast]);
  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load, refreshKey]);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System"
        title="Activity log"
        description="Audit administrative actions across the store."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
            <RefreshCw aria-hidden="true" className="size-4" /> Refresh
          </Button>
        }
      />

      <Card className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <label htmlFor="activity-module" className="block text-label-md text-ink">
            Module
          </label>
          <Select
            id="activity-module"
            value={moduleFilter}
            onChange={(event) => {
              setModuleFilter(event.target.value);
              setPage(1);
            }}
            className="w-44"
          >
            <option value="all">All modules</option>
            {MODULES.map((module) => (
              <option key={module} value={module}>
                {titleCase(module)}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="activity-action" className="block text-label-md text-ink">
            Action
          </label>
          <Select
            id="activity-action"
            value={actionFilter}
            onChange={(event) => {
              setActionFilter(event.target.value);
              setPage(1);
            }}
            className="w-40"
          >
            <option value="all">All actions</option>
            {ACTIONS.map((action) => (
              <option key={action} value={action}>
                {titleCase(action)}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="activity-from" className="block text-label-md text-ink">
            From
          </label>
          <Input
            id="activity-from"
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            className="w-40"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="activity-to" className="block text-label-md text-ink">
            To
          </label>
          <Input
            id="activity-to"
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            className="w-40"
          />
        </div>
        <p className="ml-auto flex items-center gap-2 text-body-sm text-muted">
          <ActivityIcon aria-hidden="true" className="size-4 text-accent" /> {total} event
          {total === 1 ? "" : "s"}
        </p>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-body">
            <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
              <tr>
                <th className={tableHead}>When</th>
                <th className={tableHead}>Actor</th>
                <th className={tableHead}>Action</th>
                <th className={tableHead}>Module</th>
                <th className={tableHead}>Details</th>
                <th className={tableHead}>IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    Loading activity…
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    No activity matches these filters.
                  </td>
                </tr>
              ) : (
                entries.map((entry, index) => (
                  <tr
                    key={String(entry._id ?? index)}
                    className="border-t border-line hover:bg-accent-soft/40"
                  >
                    <td className={`${tableCell} whitespace-nowrap text-muted`}>
                      {shortDate(entry.createdAt)}
                    </td>
                    <td className={tableCell}>{entry.actorName ?? "system"}</td>
                    <td className={tableCell}>
                      <Badge variant="outline">{titleCase(entry.action ?? "—")}</Badge>
                    </td>
                    <td className={tableCell}>{entry.module ? titleCase(entry.module) : "—"}</td>
                    <td className={tableCell}>
                      <span
                        className="block max-w-xs truncate text-body-sm text-muted"
                        title={detailText(entry.details)}
                      >
                        {detailText(entry.details)}
                      </span>
                      {entry.entityId ? (
                        <span className="block text-[10px] text-subtle">ID {entry.entityId}</span>
                      ) : null}
                    </td>
                    <td className={`${tableCell} text-body-sm text-muted`}>{entry.ip || "—"}</td>
                  </tr>
                ))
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
    </div>
  );
}
