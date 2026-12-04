"use client";
import { Download, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { apiGet, errorMessage } from "@/lib/api";
import { money, shortDate, titleCase } from "@/lib/format";
const defaultTab = {
  key: "sales",
  label: "Sales",
  description: "Revenue and order counts by period.",
  endpoint: "/reports/sales",
  exportable: true,
};
const tabs = [
  defaultTab,
  {
    key: "products",
    label: "Products",
    description: "Units sold and revenue per product.",
    endpoint: "/reports/products",
    exportable: true,
  },
  {
    key: "categories",
    label: "Categories",
    description: "Revenue by category and brand.",
    endpoint: "/reports/categories",
    exportable: true,
  },
  {
    key: "customers",
    label: "Customers",
    description: "Top customers by lifetime spend.",
    endpoint: "/reports/customers",
    exportable: true,
  },
  {
    key: "orders",
    label: "Orders",
    description: "Order volume and revenue by status.",
    endpoint: "/reports/orders",
    exportable: true,
  },
  {
    key: "payments",
    label: "Payments",
    description: "Payments grouped by provider and status.",
    endpoint: "/reports/payments",
    exportable: true,
  },
  {
    key: "returns",
    label: "Returns",
    description: "Return requests and refunded amounts.",
    endpoint: "/reports/returns",
    exportable: true,
  },
  {
    key: "inventory",
    label: "Inventory",
    description: "Current stock levels and thresholds.",
    endpoint: "/reports/inventory",
    exportable: true,
  },
  {
    key: "low-stock",
    label: "Low stock",
    description: "Active products at or below their low-stock threshold.",
    endpoint: "/reports/low-stock",
    exportable: true,
  },
  {
    key: "tax",
    label: "Tax / GST",
    description: "Taxable value and CGST, SGST, IGST collected by month.",
    endpoint: "/reports/tax",
    exportable: true,
  },
];
const cellClass = "px-4 py-3 align-top";
const headClass = "px-4 py-3 font-medium";
function isRowArray(value) {
  return (
    Array.isArray(value) &&
    value.every((item) => item !== null && typeof item === "object" && !Array.isArray(item))
  );
}
function cellValue(key, value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (
    /revenue|spent|amount|refunded|taxable|cgst|sgst|igst|total/i.test(key) &&
    (typeof value === "number" || typeof value === "string")
  ) {
    return money(value);
  }
  if (/date|at$/i.test(key) && (typeof value === "string" || value instanceof Date)) {
    return shortDate(value);
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}
function columnLabel(key) {
  return titleCase(key.replace(/([a-z])([A-Z])/g, "$1 $2"));
}
function statusBadge(value) {
  const normalized = value.toLowerCase();
  if (/captured|delivered|processed|active|approved|paid|success/.test(normalized)) {
    return <Badge variant="success">{value}</Badge>;
  }
  if (/failed|refunded|cancelled|rejected|inactive/.test(normalized)) {
    return <Badge variant="danger">{value}</Badge>;
  }
  return <Badge variant="outline">{value}</Badge>;
}
function ReportTable({ rows, emptyLabel }) {
  const columns = useMemo(() => Object.keys(rows[0] ?? {}), [rows]);
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left text-body">
          <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
            <tr>
              {columns.map((column) => (
                <th key={column} className={headClass}>
                  {columnLabel(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(1, columns.length)}
                  className="px-4 py-10 text-center text-muted"
                >
                  {emptyLabel}
                </td>
              </tr>
            ) : (
              rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-t border-line hover:bg-accent-soft/40">
                  {columns.map((column) => {
                    const value = row[column];
                    const isStatus = column === "status" && value !== null && value !== undefined;
                    return (
                      <td key={column} className={cellClass}>
                        {isStatus ? statusBadge(String(value)) : cellValue(column, value)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
export default function AdminReportsPage() {
  const { toast } = useToast();
  const [activeKey, setActiveKey] = useState("sales");
  const [groupBy, setGroupBy] = useState("month");
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const tabParam = sp.get("tab");
    if (tabParam && tabs.some((t) => t.key === tabParam)) {
      setActiveKey(tabParam);
    }
  }, []);
  const activeTab = tabs.find((tab) => tab.key === activeKey) ?? defaultTab;
  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const query = activeTab.key === "sales" ? `?groupBy=${groupBy}` : "";
      const result = await apiGet(`${activeTab.endpoint}${query}`);
      if (activeTab.key === "categories") {
        const report = result ?? {};
        setCategories(isRowArray(report.categories) ? report.categories : []);
        setBrands(isRowArray(report.brands) ? report.brands : []);
        setRows([]);
      } else {
        setRows(isRowArray(result) ? result : []);
        setCategories([]);
        setBrands([]);
      }
    } catch (error) {
      toast({ title: "Could not load report", description: errorMessage(error), variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [activeTab, groupBy, toast]);
  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load, refreshKey]);
  const downloadReport = async (format) => {
    if (!activeTab.exportable) {
      return;
    }
    try {
      const params = new URLSearchParams();
      if (activeTab.key === "sales") {
        params.set("groupBy", groupBy);
      }
      params.set("export", format);
      const blob = await apiGet(`${activeTab.endpoint}?${params.toString()}`, { raw: true });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${activeTab.key}-report.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast({ title: `${format.toUpperCase()} downloaded`, variant: "success" });
    } catch (error) {
      toast({ title: "Export failed", description: errorMessage(error), variant: "error" });
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System"
        title="Reports"
        description="Review sales, customers, payments, returns, and inventory performance."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
              <RefreshCw aria-hidden="true" className="size-4" /> Refresh
            </Button>
            {activeTab.exportable ? (
              <>
                <Button size="sm" variant="secondary" onClick={() => void downloadReport("pdf")}>
                  <Download aria-hidden="true" className="size-4" /> PDF
                </Button>
                <Button size="sm" onClick={() => void downloadReport("csv")}>
                  <Download aria-hidden="true" className="size-4" /> CSV
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={tab.key === activeKey}
            onClick={() => setActiveKey(tab.key)}
            className={
              tab.key === activeKey
                ? "rounded-full bg-accent px-4 py-2 text-label-sm text-on-accent"
                : "rounded-full border border-line-strong px-4 py-2 text-label-sm text-muted transition-colors hover:border-accent hover:text-accent"
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-h3">{activeTab.label} report</h2>
          <p className="text-body-sm text-muted">{activeTab.description}</p>
        </div>
        {activeTab.key === "sales" ? (
          <div className="space-y-1.5">
            <label htmlFor="report-group-by" className="block text-label-md text-ink">
              Group by
            </label>
            <Select
              id="report-group-by"
              value={groupBy}
              onChange={(event) => setGroupBy(event.target.value)}
              className="w-40"
            >
              <option value="day">Day</option>
              <option value="month">Month</option>
              <option value="year">Year</option>
            </Select>
          </div>
        ) : null}
      </div>

      {loading ? (
        <Card className="py-12 text-center text-body text-muted">Loading report…</Card>
      ) : activeTab.key === "categories" ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-label-md uppercase tracking-wide text-muted">Categories</h3>
            <ReportTable rows={categories} emptyLabel="No category revenue yet." />
          </div>
          <div className="space-y-3">
            <h3 className="text-label-md uppercase tracking-wide text-muted">Brands</h3>
            <ReportTable rows={brands} emptyLabel="No brand revenue yet." />
          </div>
        </div>
      ) : (
        <ReportTable rows={rows} emptyLabel="No report data available." />
      )}
    </div>
  );
}
