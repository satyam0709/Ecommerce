"use client";
import { RotateCcw, Save } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, fieldStyles } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api";
const groups = [
  {
    key: "site",
    label: "Site",
    description: "Storefront identity, contact information, and regional defaults.",
    fields: [
      { name: "name", label: "Site name" },
      { name: "tagline", label: "Tagline" },
      { name: "description", label: "Description", kind: "textarea", wide: true },
      { name: "announcement", label: "Announcement bar message", wide: true },
      { name: "logo", label: "Logo URL", placeholder: "/uploads/logo.png" },
      { name: "favicon", label: "Favicon URL", placeholder: "/favicon.ico" },
      { name: "email", label: "Contact email", kind: "email" },
      { name: "phone", label: "Phone" },
      { name: "address", label: "Address", kind: "textarea", wide: true },
      { name: "currency", label: "Currency code", placeholder: "INR" },
      { name: "currencySymbol", label: "Currency symbol", placeholder: "₹" },
      {
        name: "timezone",
        label: "Timezone",
        kind: "text",
        hint: "IANA timezone, e.g. Asia/Kolkata",
      },
      {
        name: "dateFormat",
        label: "Date format",
        kind: "select",
        options: [
          { label: "DD/MM/YYYY", value: "DD/MM/YYYY" },
          { label: "MM/DD/YYYY", value: "MM/DD/YYYY" },
          { label: "YYYY-MM-DD", value: "YYYY-MM-DD" },
        ],
      },
      {
        name: "language",
        label: "Language",
        kind: "select",
        options: [
          { label: "English", value: "en" },
          { label: "Hindi", value: "hi" },
        ],
      },
      { name: "adminEmail", label: "Admin notification email", kind: "email" },
      { name: "facebook", label: "Facebook URL" },
      { name: "instagram", label: "Instagram URL" },
      { name: "twitter", label: "Twitter URL" },
      { name: "youtube", label: "YouTube URL" },
    ],
    booleans: [
      {
        name: "maintenanceMode",
        label: "Maintenance mode",
        hint: "Temporarily show a maintenance notice to shoppers.",
      },
    ],
  },
  {
    key: "tax",
    label: "Tax",
    description: "Default GST registration details and tax behaviour.",
    fields: [
      { name: "gstNumber", label: "GST number" },
      { name: "state", label: "State" },
      { name: "defaultRate", label: "Default rate (%)", kind: "number" },
    ],
    booleans: [{ name: "inclusive", label: "Prices include tax" }],
  },
  {
    key: "shipping",
    label: "Shipping",
    description: "Default shipping charge and free-shipping threshold.",
    fields: [
      { name: "freeShippingThreshold", label: "Free shipping above", kind: "number" },
      { name: "defaultCharge", label: "Default charge", kind: "number" },
    ],
  },
  {
    key: "smtp",
    label: "SMTP",
    description: "Credentials used to send transactional email.",
    fields: [
      { name: "host", label: "Host" },
      { name: "port", label: "Port", kind: "number" },
      { name: "user", label: "Username" },
      { name: "password", label: "Password", kind: "password" },
      { name: "from", label: "From address", kind: "email" },
    ],
  },
  {
    key: "seo",
    label: "SEO",
    description: "Default metadata used when a page does not define its own.",
    fields: [
      { name: "title", label: "Default title" },
      { name: "description", label: "Default description", kind: "textarea", wide: true },
      { name: "canonical", label: "Canonical URL", placeholder: "https://example.com" },
    ],
  },
];
function emptyDrafts() {
  return { site: {}, tax: {}, shipping: {}, smtp: {}, seo: {} };
}
function toDraft(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const draft = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
      draft[key] = item;
    }
  }
  return draft;
}
function recordFrom(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value;
}
export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState({});
  const [drafts, setDrafts] = useState(emptyDrafts);
  const [activeKey, setActiveKey] = useState("site");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const applySettings = useCallback((result) => {
    setSettings(result);
    const next = emptyDrafts();
    for (const group of groups) {
      next[group.key] = toDraft(result[group.key]);
    }
    setDrafts(next);
  }, []);
  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      applySettings(await apiGet("/settings/admin"));
    } catch (error) {
      toast({
        title: "Could not load settings",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [applySettings, toast]);
  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);
  const activeGroup = groups.find((group) => group.key === activeKey) ?? groups[0];
  const activeDraft = drafts[activeKey] ?? {};
  const setValue = (name, value) => {
    setDrafts((current) => ({
      ...current,
      [activeKey]: { ...(current[activeKey] ?? {}), [name]: value },
    }));
  };
  const save = async () => {
    setSavingKey(activeKey);
    try {
      const value = { ...recordFrom(settings[activeKey]), ...activeDraft };
      await apiPatch(`/settings/${activeKey}`, { value });
      toast({ title: `${activeGroup.label} settings saved`, variant: "success" });
      await load();
    } catch (error) {
      toast({ title: "Save failed", description: errorMessage(error), variant: "error" });
    } finally {
      setSavingKey("");
    }
  };
  const reset = async () => {
    setSavingKey(activeKey);
    try {
      const defaults = await apiPost(`/settings/reset/${activeKey}`);
      setSettings((current) => ({ ...current, [activeKey]: defaults }));
      setDrafts((current) => ({ ...current, [activeKey]: toDraft(defaults) }));
      toast({ title: `${activeGroup.label} settings reset`, variant: "success" });
    } catch (error) {
      toast({ title: "Reset failed", description: errorMessage(error), variant: "error" });
    } finally {
      setSavingKey("");
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Configure the storefront, tax, shipping, email delivery, and default SEO metadata."
      />

      <div className="flex flex-wrap gap-2">
        {groups.map((group) => (
          <button
            key={group.key}
            type="button"
            aria-pressed={group.key === activeKey}
            onClick={() => setActiveKey(group.key)}
            className={
              group.key === activeKey
                ? "rounded-full bg-accent px-4 py-2 text-label-sm text-on-accent"
                : "rounded-full border border-line-strong px-4 py-2 text-label-sm text-muted transition-colors hover:border-accent hover:text-accent"
            }
          >
            {group.label}
          </button>
        ))}
      </div>

      <Card className="space-y-6">
        <div>
          <h2 className="text-h3">{activeGroup.label} settings</h2>
          <p className="text-body-sm text-muted">{activeGroup.description}</p>
        </div>

        {loading ? (
          <p className="py-10 text-center text-body text-muted">Loading settings…</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {activeGroup.fields.map((field) => (
              <div key={field.name} className={`space-y-1.5 ${field.wide ? "sm:col-span-2" : ""}`}>
                <label htmlFor={`setting-${field.name}`} className="block text-label-md text-ink">
                  {field.label}
                </label>
                {field.options ? (
                  <Select
                    id={`setting-${field.name}`}
                    value={String(activeDraft[field.name] ?? "")}
                    onChange={(event) => setValue(field.name, event.target.value)}
                  >
                    {field.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                ) : field.kind === "textarea" ? (
                  <Textarea
                    id={`setting-${field.name}`}
                    rows={3}
                    value={String(activeDraft[field.name] ?? "")}
                    onChange={(event) => setValue(field.name, event.target.value)}
                    placeholder={field.placeholder}
                  />
                ) : (
                  <Input
                    id={`setting-${field.name}`}
                    type={field.kind ?? "text"}
                    className={fieldStyles}
                    value={String(activeDraft[field.name] ?? "")}
                    onChange={(event) =>
                      setValue(
                        field.name,
                        field.kind === "number" ? Number(event.target.value) : event.target.value,
                      )
                    }
                    placeholder={field.placeholder}
                  />
                )}
                {field.hint ? <p className="text-body-sm text-subtle">{field.hint}</p> : null}
              </div>
            ))}

            {(activeGroup.booleans ?? []).map((booleanField) => (
              <div
                key={booleanField.name}
                className="flex items-center justify-between gap-4 rounded-full border border-line px-4 py-2 sm:col-span-2"
              >
                <div>
                  <p className="text-label-md text-ink">{booleanField.label}</p>
                  {booleanField.hint ? (
                    <p className="text-body-sm text-subtle">{booleanField.hint}</p>
                  ) : null}
                </div>
                <Switch
                  checked={Boolean(activeDraft[booleanField.name])}
                  onCheckedChange={(checked) => setValue(booleanField.name, checked)}
                  label={booleanField.label}
                />
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
          <Button variant="secondary" onClick={() => void reset()} disabled={Boolean(savingKey)}>
            <RotateCcw aria-hidden="true" className="size-4" /> Reset defaults
          </Button>
          <Button onClick={() => void save()} disabled={Boolean(savingKey)}>
            <Save aria-hidden="true" className="size-4" /> {savingKey ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
