"use client";
import { CheckCircle2, ClipboardCheck, Info, RefreshCw, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/format";
const emptyForm = {
  siteName: "",
  adminName: "",
  adminEmail: "",
  adminPassword: "",
  currency: "INR",
  timezone: "Asia/Kolkata",
  demoData: true,
  licenseKey: "",
};
function nodeMajor(version) {
  const match = /^v?(\d+)/.exec(version);
  return match?.[1] ? Number(match[1]) : 0;
}
export default function AdminInstallationPage() {
  const { toast } = useToast();
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [setupToken, setSetupToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [installing, setInstalling] = useState(false);
  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      setStatus(await apiGet("/installation/status"));
    } catch (error) {
      toast({
        title: "Could not load installation status",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);
  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };
  const install = async () => {
    setInstalling(true);
    try {
      await apiPost(
        "/installation/install",
        {
          siteName: form.siteName,
          adminName: form.adminName,
          adminEmail: form.adminEmail,
          adminPassword: form.adminPassword,
          currency: form.currency,
          timezone: form.timezone,
          demoData: form.demoData,
          licenseKey: form.licenseKey,
        },
        { headers: { "x-installation-token": setupToken } },
      );
      toast({ title: "Installation complete", variant: "success" });
      setForm(emptyForm);
      setSetupToken("");
      await load();
    } catch (error) {
      toast({ title: "Installation failed", description: errorMessage(error), variant: "error" });
    } finally {
      setInstalling(false);
    }
  };
  const nodeVersion = status?.nodeVersion ?? "";
  const checks = [
    {
      label: "MongoDB connection",
      detail: status?.mongoConfigured ? "MONGODB_URI is configured" : "MONGODB_URI is missing",
      passed: Boolean(status?.mongoConfigured),
    },
    {
      label: "Node.js runtime",
      detail: nodeVersion || "Unknown",
      passed: nodeMajor(nodeVersion) >= 18,
    },
    {
      label: "Administrator account",
      detail: status?.installed ? "An admin account exists" : "No admin account yet",
      passed: Boolean(status?.installed),
    },
    {
      label: "Installer lock",
      detail: status?.locked ? "First-run wizard is closed" : "First-run wizard is still open",
      passed: Boolean(status?.locked),
    },
    {
      label: "Application version",
      detail: status?.version ?? "—",
      passed: Boolean(status?.version),
    },
  ];
  const allPassed = checks.every((check) => check.passed);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System"
        title="Installation"
        description="Verify the runtime checklist and complete the first-run setup when needed."
        actions={
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw aria-hidden="true" className="size-4" /> Refresh status
          </Button>
        }
      />

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <ClipboardCheck aria-hidden="true" className="size-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-h3">{allPassed ? "Installation complete" : "Setup required"}</h2>
            <p className="max-w-2xl text-body text-muted">
              {status?.completedAt
                ? `Completed on ${shortDate(status.completedAt)}.`
                : "Complete the checklist below to finish setting up the store."}
            </p>
          </div>
        </div>
        <Badge variant={allPassed ? "success" : "warning"}>{allPassed ? "Ready" : "Pending"}</Badge>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-h3">Requirements</h2>
        </div>
        {loading ? (
          <p className="px-5 py-10 text-center text-body text-muted">Checking installation…</p>
        ) : (
          <ul className="divide-y divide-line">
            {checks.map((check) => (
              <li key={check.label} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="flex items-center gap-3">
                  {check.passed ? (
                    <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-success" />
                  ) : (
                    <XCircle aria-hidden="true" className="size-5 shrink-0 text-danger" />
                  )}
                  <div>
                    <p className="text-body text-ink">{check.label}</p>
                    <p className="text-body-sm text-subtle">{check.detail}</p>
                  </div>
                </div>
                <Badge variant={check.passed ? "success" : "danger"}>
                  {check.passed ? "Pass" : "Fail"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {status?.installed ? (
        <Card className="flex items-start gap-3 border-line bg-accent-soft/60">
          <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent" />
          <div className="space-y-1.5">
            <h2 className="text-h3">First-run wizard locked</h2>
            <p className="text-body text-muted">
              Installation is locked after the initial setup. The one-time wizard is exposed through
              <code className="mx-1 rounded-sm bg-surface px-1.5 py-0.5 text-body-sm">
                POST /installation/install
              </code>
              and requires the one-time setup token plus an empty administrator table. Use Settings
              for ongoing configuration.
            </p>
          </div>
        </Card>
      ) : (
        <Card className="space-y-5">
          <div>
            <h2 className="text-h3">Run first-run setup</h2>
            <p className="text-body-sm text-muted">
              This creates the super administrator, seeds settings, and locks the installer.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="install-token" className="block text-label-md text-ink">
                One-time setup token <span className="text-danger">*</span>
              </label>
              <Input
                id="install-token"
                type="password"
                autoComplete="off"
                value={setupToken}
                onChange={(event) => setSetupToken(event.target.value)}
                placeholder="Provided by the server operator"
              />
              <p className="text-body-sm text-subtle">
                Enter the INSTALLATION_SETUP_TOKEN configured on the API server.
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="install-site" className="block text-label-md text-ink">
                Site name <span className="text-danger">*</span>
              </label>
              <Input
                id="install-site"
                value={form.siteName}
                onChange={(event) => update("siteName", event.target.value)}
                placeholder="Loom & Line"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="install-admin-name" className="block text-label-md text-ink">
                Admin name <span className="text-danger">*</span>
              </label>
              <Input
                id="install-admin-name"
                value={form.adminName}
                onChange={(event) => update("adminName", event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="install-admin-email" className="block text-label-md text-ink">
                Admin email <span className="text-danger">*</span>
              </label>
              <Input
                id="install-admin-email"
                type="email"
                value={form.adminEmail}
                onChange={(event) => update("adminEmail", event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="install-admin-password" className="block text-label-md text-ink">
                Admin password <span className="text-danger">*</span>
              </label>
              <Input
                id="install-admin-password"
                type="password"
                value={form.adminPassword}
                onChange={(event) => update("adminPassword", event.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="install-currency" className="block text-label-md text-ink">
                Currency
              </label>
              <Input
                id="install-currency"
                value={form.currency}
                onChange={(event) => update("currency", event.target.value)}
                placeholder="INR"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="install-timezone" className="block text-label-md text-ink">
                Timezone
              </label>
              <Input
                id="install-timezone"
                value={form.timezone}
                onChange={(event) => update("timezone", event.target.value)}
                placeholder="Asia/Kolkata"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="install-license" className="block text-label-md text-ink">
                License key
              </label>
              <Input
                id="install-license"
                value={form.licenseKey}
                onChange={(event) => update("licenseKey", event.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="flex items-center gap-3 sm:col-span-2">
              <Switch
                checked={form.demoData}
                onCheckedChange={(checked) => update("demoData", checked)}
                label="Install demo data"
              />
              <span className="text-body text-muted">Seed sample products and content</span>
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              disabled={
                installing ||
                setupToken.length < 32 ||
                form.siteName.trim().length < 2 ||
                form.adminName.trim().length < 2 ||
                !form.adminEmail.includes("@") ||
                form.adminPassword.length < 8
              }
              onClick={() => void install()}
            >
              {installing ? "Installing…" : "Complete installation"}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
