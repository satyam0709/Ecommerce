"use client";
import { Eye, Mail, Save, Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiList, apiPatch, apiPost, errorMessage } from "@/lib/api";

const variables = [
  "{{name}}",
  "{{siteName}}",
  "{{otp}}",
  "{{orderNumber}}",
  "{{status}}",
  "{{total}}",
];

export default function AdminEmailTemplatesPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [draft, setDraft] = useState({ subject: "", body: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [testEmail, setTestEmail] = useState("");
  const [sending, setSending] = useState(false);
  const selected = templates.find((template) => template.key === selectedKey) ?? null;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiList("/email-templates?limit=100");
      setTemplates(result.items);
      setSelectedKey((current) => current || result.items[0]?.key || "");
    } catch (error) {
      toast({
        title: "Could not load templates",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selected) return;
    queueMicrotask(() => {
      setDraft({ subject: selected.subject ?? "", body: selected.body ?? "" });
    });
  }, [selected]);

  const insertVariable = (variable) => {
    setDraft((current) => ({ ...current, body: `${current.body}${variable}` }));
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await apiPatch(`/email-templates/${selected._id}`, {
        subject: draft.subject,
        body: draft.body,
      });
      toast({ title: "Template saved", variant: "success" });
      await load();
    } catch (error) {
      toast({ title: "Save failed", description: errorMessage(error), variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const renderPreview = async () => {
    if (!selected) return;
    try {
      const rendered = await apiPost(`/email-templates/preview/${selected.key}`, { values: {} });
      setPreview(rendered);
    } catch (error) {
      toast({ title: "Preview failed", description: errorMessage(error), variant: "error" });
    }
  };

  const sendTest = async () => {
    if (!selected || !testEmail.trim()) return;
    setSending(true);
    try {
      await apiPost("/notifications/test", { to: testEmail.trim(), type: selected.key });
      toast({ title: "Test email queued", variant: "success" });
    } catch (error) {
      toast({ title: "Could not send test", description: errorMessage(error), variant: "error" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Content"
        title="Email templates"
        description="Edit the transactional emails sent for registration, orders, shipping and refunds."
        actions={<Badge variant="outline">{templates.length} templates</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <Card padding="none" className="h-fit overflow-hidden">
          {loading ? (
            <p className="p-4 text-body text-muted">Loading…</p>
          ) : (
            <ul className="divide-y divide-line">
              {templates.map((template) => (
                <li key={template._id}>
                  <button
                    type="button"
                    onClick={() => setSelectedKey(template.key)}
                    className={`w-full px-4 py-3 text-left text-label-sm transition-colors hover:bg-accent-soft ${
                      template.key === selectedKey ? "bg-accent-soft text-accent" : "text-ink"
                    }`}
                  >
                    <span className="block font-medium">{template.key.replace(/_/g, " ")}</span>
                    <span className="block truncate text-body-sm text-muted">
                      {template.subject}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {selected ? (
          <Card className="space-y-5">
            <div>
              <h2 className="text-h3 capitalize">{selected.key.replace(/_/g, " ")}</h2>
              <p className="text-body-sm text-muted">
                Variables are replaced when the email is sent. Preview uses sample values.
              </p>
            </div>
            <label className="block space-y-1.5">
              <span className="block text-label-md text-ink">Subject</span>
              <Input
                value={draft.subject}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, subject: event.target.value }))
                }
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-label-md text-ink">Body</span>
              <Textarea
                rows={10}
                value={draft.body}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, body: event.target.value }))
                }
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-body-sm text-muted">Insert:</span>
              {variables.map((variable) => (
                <button
                  key={variable}
                  type="button"
                  onClick={() => insertVariable(variable)}
                  className="rounded-full border border-line px-2.5 py-1 text-label-sm text-muted transition-colors hover:border-accent hover:text-accent"
                >
                  {variable}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-line pt-5">
              <Button onClick={() => void save()} disabled={saving}>
                <Save aria-hidden="true" className="size-4" />{" "}
                {saving ? "Saving…" : "Save template"}
              </Button>
              <Button variant="secondary" onClick={() => void renderPreview()}>
                <Eye aria-hidden="true" className="size-4" /> Preview
              </Button>
            </div>
            <div className="rounded-lg border border-line p-4">
              <p className="text-label-md text-ink">Send a test email</p>
              <p className="text-body-sm text-muted">
                Requires SMTP settings in System → Settings. Without SMTP the message is logged as
                an outbox record.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Input
                  type="email"
                  placeholder="you@example.com"
                  value={testEmail}
                  onChange={(event) => setTestEmail(event.target.value)}
                  className="max-w-xs"
                />
                <Button
                  variant="secondary"
                  onClick={() => void sendTest()}
                  disabled={sending || !testEmail.trim()}
                >
                  <Send aria-hidden="true" className="size-4" />{" "}
                  {sending ? "Sending…" : "Send test"}
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <Card className="py-16 text-center text-body text-muted">
            <Mail aria-hidden="true" className="mx-auto size-8 text-subtle" />
            <p className="mt-3">Select a template to edit it.</p>
          </Card>
        )}
      </div>

      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        title={preview?.subject || "Preview"}
        footer={
          <Button variant="secondary" onClick={() => setPreview(null)}>
            Close
          </Button>
        }
      >
        <p className="whitespace-pre-wrap text-body text-muted">{preview?.body}</p>
      </Modal>
    </div>
  );
}
