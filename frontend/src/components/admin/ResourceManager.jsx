"use client";
import { Download, ImagePlus, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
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
function groupFields(fields) {
  const groups = [];
  for (const field of fields) {
    const section = field.section ?? "";
    const current = groups.at(-1);
    if (current && current.section === section) {
      current.fields.push(field);
    } else {
      groups.push({ section, fields: [field] });
    }
  }
  return groups;
}
function isWideField(field) {
  return field.wide === true || field.kind === "textarea" || field.kind === "json";
}
function singularize(label) {
  const lower = label.toLowerCase();
  if (lower.endsWith("ies")) {
    return `${lower.slice(0, -3)}y`;
  }
  if (/(?:s|x|z|ch|sh)es$/.test(lower)) {
    return lower.slice(0, -2);
  }
  if (lower.endsWith("s") && !lower.endsWith("ss")) {
    return lower.slice(0, -1);
  }
  return lower;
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
  const formId = useId();
  const singularTitle = singularize(title);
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
  const formGroups = useMemo(() => groupFields(formFields), [formFields]);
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
    if (!window.confirm(`Delete this ${singularTitle}? This cannot be undone.`)) {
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
                        {field.render
                          ? field.render(getPath(row, field.name), row)
                          : display(getPath(row, field.name))}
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
        title={isNew ? `Add ${singularTitle}` : `Edit ${singularTitle}`}
        size={formFields.length <= 2 ? "sm" : formFields.length <= 4 ? "md" : "lg"}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditing(null);
                setIsNew(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form={formId} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </>
        }
      >
        <form
          id={formId}
          className="space-y-8"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {formGroups.map((group, groupIndex) => (
            <section key={`${group.section}-${groupIndex}`} className="space-y-4">
              {group.section ? (
                <div className="flex items-center gap-3">
                  <h3 className="text-label-sm font-semibold tracking-[0.16em] text-subtle uppercase">
                    {group.section}
                  </h3>
                  <span aria-hidden="true" className="h-px flex-1 bg-line" />
                </div>
              ) : null}
              <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                {group.fields.map((field) => {
                  const value = getPath(values, field.name);
                  const fieldId = `field-${field.name}`;
                  return (
                    <div
                      key={field.name}
                      className={cn("space-y-2", isWideField(field) && "sm:col-span-2")}
                    >
                      <label className="block text-label-md font-medium text-ink" htmlFor={fieldId}>
                        {field.label}
                        {field.required ? <span className="ml-1 text-danger">*</span> : null}
                      </label>
                      {field.kind === "boolean" ? (
                        <div className="flex h-11 items-center justify-between gap-3 rounded-full border border-line bg-surface px-4">
                          <span className="text-body text-muted">
                            {value ? "Enabled" : "Disabled"}
                          </span>
                          <Switch
                            checked={Boolean(value)}
                            onCheckedChange={(checked) => setValue(field, checked)}
                            label={field.label}
                          />
                        </div>
                      ) : field.kind === "textarea" || field.kind === "json" ? (
                        <Textarea
                          id={fieldId}
                          value={
                            typeof value === "string"
                              ? value
                              : value
                                ? JSON.stringify(value, null, 2)
                                : ""
                          }
                          onChange={(event) => setValue(field, event.target.value)}
                          placeholder={field.placeholder}
                          rows={field.rows ?? (field.kind === "json" ? 6 : 3)}
                          className={field.kind === "json" ? "font-mono" : "min-h-24"}
                        />
                      ) : field.kind === "image" ? (
                        <div className="rounded-lg border border-dashed border-line-strong bg-section/40 p-3">
                          <div className="flex items-center gap-3">
                            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface">
                              {value ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={String(value)}
                                  alt=""
                                  className="size-full object-cover"
                                />
                              ) : (
                                <ImagePlus aria-hidden="true" className="size-5 text-subtle" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <label
                                  htmlFor={fieldId}
                                  className="inline-flex cursor-pointer items-center rounded-full border border-line bg-surface px-3 py-1.5 text-label-sm text-ink transition-colors hover:border-line-strong hover:bg-accent-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/30"
                                >
                                  {value ? "Replace image" : "Upload image"}
                                  <input
                                    id={fieldId}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="sr-only"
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
                                </label>
                                {value ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setValue(field, "")}
                                  >
                                    <Trash2 aria-hidden="true" className="size-3.5" />
                                    Remove
                                  </Button>
                                ) : null}
                              </div>
                              <p className="text-body-sm text-subtle">
                                JPG, PNG or WebP · up to 5 MB
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : field.kind === "select" ? (
                        <Select
                          id={fieldId}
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
                          id={fieldId}
                          type={field.kind ?? "text"}
                          value={value === undefined || value === null ? "" : String(value)}
                          onChange={(event) => setValue(field, event.target.value)}
                          placeholder={field.placeholder}
                          autoComplete="off"
                          className={fieldStyles}
                        />
                      )}
                      {field.hint ? <p className="text-body-sm text-subtle">{field.hint}</p> : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </form>
        {error ? (
          <div
            role="alert"
            className="mt-5 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-body-sm text-danger"
          >
            {error}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
