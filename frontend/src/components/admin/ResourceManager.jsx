"use client";
import { Download, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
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
import { apiDelete, apiGet, apiPatch, apiPost, apiList, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils/cn";
function getPath(row, path) {
  return path.split(".").reduce((value, key) => {
    if (value && typeof value === "object") {
      return value[key];
    }
    return undefined;
  }, row);
}
function setPath(target, path, value) {
  const keys = path.split(".");
  let cursor = target;
  keys.forEach((key, index) => {
    if (index === keys.length - 1) {
      cursor[key] = value;
      return;
    }
    if (typeof cursor[key] !== "object" || cursor[key] === null) {
      cursor[key] = {};
    }
    cursor = cursor[key];
  });
}
function display(value) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-subtle">—</span>;
  }
  if (typeof value === "boolean") {
    return <Badge variant={value ? "success" : "outline"}>{value ? "Yes" : "No"}</Badge>;
  }
  if (Array.isArray(value)) {
    return value.length ? `${value.length} item(s)` : "—";
  }
  if (typeof value === "object") {
    const object = value;
    if (typeof object.name === "string") {
      return object.name;
    }
    return JSON.stringify(value).slice(0, 60);
  }
  const text = String(value);
  if (/^(active|approved|paid|delivered|published|captured|true)$/i.test(text)) {
    return <Badge variant="success">{text}</Badge>;
  }
  if (/^(inactive|pending|rejected|failed|cancelled|refunded|blocked|draft)$/i.test(text)) {
    return <Badge variant="warning">{text}</Badge>;
  }
  return text.length > 64 ? `${text.slice(0, 64)}…` : text;
}
export function ResourceManager({
  endpoint,
  title,
  description,
  eyebrow,
  fields,
  idKey = "_id",
  searchPlaceholder = "Search records…",
  query,
  defaultValues,
  actions,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  onSaved,
  transformPayload,
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const tableFields = useMemo(() => fields.filter((field) => field.table !== false), [fields]);
  const formFields = useMemo(() => fields.filter((field) => field.form !== false), [fields]);
  const queryString = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (search) {
      params.set("search", search);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value) {
        params.set(key, value);
      }
    }
    return params.toString();
  }, [page, search, query]);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiList(`${endpoint}?${queryString}`);
      setRows(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (err) {
      toast({
        title: `Could not load ${title.toLowerCase()}`,
        description: errorMessage(err),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [endpoint, queryString, title, toast]);
  useEffect(() => {
    void load();
  }, [load, refreshKey]);
  const openCreate = () => {
    setIsNew(true);
    setEditing(null);
    setValues({ ...(defaultValues ?? {}) });
    setError("");
  };
  const openEdit = (row) => {
    setIsNew(false);
    setEditing(row);
    setValues({ ...row });
    setError("");
  };
  const setValue = (field, value) => {
    setValues((current) => {
      const next = { ...current };
      setPath(next, field.name, field.transform ? field.transform(value) : value);
      return next;
    });
  };
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {};
      for (const field of formFields) {
        const value = getPath(values, field.name);
        if (value !== undefined) {
          setPath(payload, field.name, field.transform ? field.transform(value) : value);
        }
      }
      const body = transformPayload ? transformPayload(payload) : payload;
      if (isNew) {
        await apiPost(`${endpoint}`, body);
      } else if (editing) {
        await apiPatch(`${endpoint}/${String(editing[idKey])}`, body);
      }
      toast({ title: isNew ? "Created" : "Saved", variant: "success" });
      setEditing(null);
      setIsNew(false);
      await load();
      onSaved?.();
    } catch (err) {
      setError(errorMessage(err));
      toast({ title: "Save failed", description: errorMessage(err), variant: "error" });
    } finally {
      setSaving(false);
    }
  };
  const remove = async (row) => {
    if (
      !window.confirm(
        `Delete this ${title.toLowerCase().replace(/s$/, "")}? This cannot be undone.`,
      )
    ) {
      return;
    }
    try {
      await apiDelete(`${endpoint}/${String(row[idKey])}`);
      toast({ title: "Deleted", variant: "success" });
      await load();
    } catch (err) {
      toast({ title: "Delete failed", description: errorMessage(err), variant: "error" });
    }
  };
  const exportCsv = async () => {
    try {
      const blob = await apiGet(`${endpoint}?${queryString}&export=csv`, { raw: true });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${title.toLowerCase().replace(/\s+/g, "-")}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: "Export failed", description: errorMessage(err), variant: "error" });
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        actions={
          <div className="flex flex-wrap gap-2">
            {actions}
            <Button variant="secondary" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
              <RefreshCw aria-hidden="true" className="size-4" /> Refresh
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void exportCsv()}>
              <Download aria-hidden="true" className="size-4" /> Export
            </Button>
            {canCreate ? (
              <Button size="sm" onClick={openCreate}>
                <Plus aria-hidden="true" className="size-4" /> Add new
              </Button>
            ) : null}
          </div>
        }
      />

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-56 flex-1">
            <Search
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle"
            />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
              className="pl-9"
            />
          </div>
          <p className="text-body-sm text-muted">
            {total} record{total === 1 ? "" : "s"}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-body">
            <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
              <tr>
                {tableFields.map((field) => (
                  <th key={field.name} className="px-4 py-3 font-medium">
                    {field.label}
                  </th>
                ))}
                {canEdit || canDelete ? (
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={tableFields.length + 1}
                    className="px-4 py-10 text-center text-muted"
                  >
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={tableFields.length + 1}
                    className="px-4 py-10 text-center text-muted"
                  >
                    No records found.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr
                    key={String(row[idKey] ?? index)}
                    className="border-t border-line hover:bg-accent-soft/40"
                  >
                    {tableFields.map((field) => (
                      <td key={field.name} className="px-4 py-3 align-top">
                        {display(getPath(row, field.name))}
                      </td>
                    ))}
                    {canEdit || canDelete ? (
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          {canEdit ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEdit(row)}
                              aria-label="Edit"
                            >
                              <Pencil aria-hidden="true" className="size-4" />
                            </Button>
                          ) : null}
                          {canDelete ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void remove(row)}
                              aria-label="Delete"
                            >
                              <Trash2 aria-hidden="true" className="size-4 text-danger" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    ) : null}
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

      <Modal
        open={isNew || editing !== null}
        onClose={() => {
          setEditing(null);
          setIsNew(false);
        }}
        title={
          isNew
            ? `Add ${title.toLowerCase().replace(/s$/, "")}`
            : `Edit ${title.toLowerCase().replace(/s$/, "")}`
        }
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(null);
                setIsNew(false);
              }}
            >
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {formFields.map((field) => {
            const value = getPath(values, field.name);
            return (
              <div
                key={field.name}
                className={cn(
                  "space-y-1.5",
                  (field.kind === "textarea" || field.kind === "json") && "sm:col-span-2",
                )}
              >
                <label className="block text-label-md text-ink" htmlFor={`field-${field.name}`}>
                  {field.label}
                  {field.required ? <span className="ml-1 text-danger">*</span> : null}
                </label>
                {field.kind === "boolean" ? (
                  <div className="flex h-11 items-center gap-3 rounded-full border border-line px-4">
                    <Switch
                      checked={Boolean(value)}
                      onCheckedChange={(checked) => setValue(field, checked)}
                      label={field.label}
                    />
                    <span className="text-body text-muted">{value ? "Enabled" : "Disabled"}</span>
                  </div>
                ) : field.kind === "textarea" || field.kind === "json" ? (
                  <Textarea
                    id={`field-${field.name}`}
                    value={
                      typeof value === "string"
                        ? value
                        : value
                          ? JSON.stringify(value, null, 2)
                          : ""
                    }
                    onChange={(event) => setValue(field, event.target.value)}
                    placeholder={field.placeholder}
                    rows={field.kind === "json" ? 6 : 4}
                    className="font-mono"
                  />
                ) : field.kind === "image" ? (
                  <div className="space-y-2">
                    {value ? (
                      <img
                        src={String(value)}
                        alt=""
                        className="h-24 w-full max-w-xs rounded-md border border-line object-cover"
                      />
                    ) : null}
                    <input
                      id={`field-${field.name}`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="block text-body-sm"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        if (file.size > 5 * 1024 * 1024) {
                          toast({
                            title: "Image too large",
                            description: "Choose an image under 5 MB.",
                            variant: "error",
                          });
                          event.target.value = "";
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => setValue(field, String(reader.result));
                        reader.readAsDataURL(file);
                      }}
                    />
                    {value ? (
                      <Button variant="ghost" size="sm" onClick={() => setValue(field, "")}>
                        Remove image
                      </Button>
                    ) : null}
                  </div>
                ) : field.kind === "select" ? (
                  <Select
                    id={`field-${field.name}`}
                    value={value === undefined || value === null ? "" : String(value)}
                    onChange={(event) => setValue(field, event.target.value)}
                  >
                    <option value="">Select…</option>
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input
                    id={`field-${field.name}`}
                    type={field.kind ?? "text"}
                    value={value === undefined || value === null ? "" : String(value)}
                    onChange={(event) => setValue(field, event.target.value)}
                    placeholder={field.placeholder}
                    className={fieldStyles}
                  />
                )}
                {field.hint ? <p className="text-body-sm text-subtle">{field.hint}</p> : null}
              </div>
            );
          })}
        </div>
        {error ? (
          <p role="alert" className="mt-4 text-body-sm text-danger">
            {error}
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
