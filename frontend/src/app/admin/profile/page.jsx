"use client";
import { LogOut, Save, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { apiDelete, apiGet, apiList, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function AdminProfilePage() {
  const router = useRouter();
  const { user, refresh, logout, logoutAll } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [saving, setSaving] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState("");

  const [totpEnabled, setTotpEnabled] = useState(false);
  const [totpLoading, setTotpLoading] = useState(false);
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpPassword, setTotpPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [totpSetup, setTotpSetup] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState([]);

  useEffect(() => {
    if (!user) return;
    setName(user.name ?? "");
    setMobile(user.mobile ?? "");
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setSessionsLoading(true);
    void apiList("/auth/sessions")
      .then(({ items }) => {
        if (active) setSessions(items ?? []);
      })
      .catch((cause) => {
        if (active) {
          toast({
            title: "Could not load active sessions",
            description: errorMessage(cause),
            variant: "error",
          });
        }
      })
      .finally(() => {
        if (active) setSessionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, toast]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setTotpLoading(true);
    void apiGet("/auth/totp")
      .then((result) => {
        if (active) setTotpEnabled(Boolean(result?.enabled));
      })
      .catch(() => {
        if (active) setTotpEnabled(false);
      })
      .finally(() => {
        if (active) setTotpLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) return null;

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await apiPatch("/auth/me", { name, mobile: mobile || undefined });
      await refresh();
      toast({ title: "Profile updated", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not update profile",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoutAll = async () => {
    setSigningOutAll(true);
    try {
      await logoutAll();
      router.replace("/admin/login");
    } catch (cause) {
      toast({
        title: "Could not sign out all devices",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setSigningOutAll(false);
    }
  };

  const handleRevokeSession = async (session) => {
    setRevokingSessionId(session.id);
    try {
      await apiDelete(`/auth/sessions/${session.id}`);
      setSessions((current) => current.filter((item) => item.id !== session.id));
      if (session.current) {
        await logout();
        router.replace("/admin/login");
        return;
      }
      toast({ title: "Device signed out", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not sign out this device",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setRevokingSessionId("");
    }
  };

  const handleStartTotpSetup = async () => {
    setTotpBusy(true);
    try {
      const setup = await apiPost("/auth/totp/setup", { password: totpPassword });
      setTotpSetup(setup);
      setTotpPassword("");
      setTotpCode("");
    } catch (cause) {
      toast({
        title: "Could not start two-factor setup",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleEnableTotp = async () => {
    setTotpBusy(true);
    try {
      const result = await apiPost("/auth/totp/enable", { code: totpCode });
      setTotpEnabled(true);
      setTotpSetup(null);
      setRecoveryCodes(result.recoveryCodes ?? []);
      setTotpCode("");
      toast({
        title: "Two-factor authentication enabled",
        description: "Save your recovery codes now. They will only be shown once.",
        variant: "success",
      });
    } catch (cause) {
      toast({
        title: "Could not enable two-factor authentication",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async () => {
    setTotpBusy(true);
    try {
      await apiPost("/auth/totp/disable", { password: totpPassword, code: totpCode });
      setTotpEnabled(false);
      setRecoveryCodes([]);
      setTotpPassword("");
      setTotpCode("");
      toast({ title: "Two-factor authentication disabled", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not disable two-factor authentication",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleCopyRecoveryCodes = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join("\n"));
      setRecoveryCodes([]);
      toast({ title: "Recovery codes copied", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not copy recovery codes",
        description: errorMessage(cause),
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account & Security"
        title="Profile & Two-Factor Security"
        description="Manage your administrator profile, active sign-in sessions, and authenticator 2FA without leaving the admin workspace."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card padding="md" className="rounded-2xl">
          <h2 className="text-h3 font-semibold">Profile Details</h2>
          <form className="mt-4 space-y-4" onSubmit={(e) => void handleSaveProfile(e)}>
            <FormField id="admin-profile-name" label="Full name" required>
              {(field) => (
                <Input
                  {...field}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField id="admin-profile-email" label="Email">
              {(field) => <Input {...field} value={user.email} disabled />}
            </FormField>
            <FormField id="admin-profile-mobile" label="Mobile">
              {(field) => (
                <Input
                  {...field}
                  value={mobile}
                  placeholder="+91 98765 43210"
                  onChange={(e) => setMobile(e.target.value)}
                />
              )}
            </FormField>
            <Button type="submit" disabled={saving}>
              <Save aria-hidden="true" className="size-4" />
              {saving ? "Saving…" : "Save profile"}
            </Button>
          </form>
        </Card>

        <Card padding="md" className="rounded-2xl">
          <div className="flex items-center gap-2">
            <ShieldCheck aria-hidden="true" className="size-5 text-accent" />
            <h2 className="text-h3 font-semibold">Two-Factor Authentication</h2>
          </div>
          <p className="mt-1 text-body-sm text-muted">
            Require a 6-digit authenticator code when signing in to your {user.role} account.
          </p>

          {totpLoading ? (
            <p className="mt-4 text-body-sm text-muted">Checking two-factor status…</p>
          ) : totpSetup ? (
            <div className="mt-4 space-y-4">
              <p className="text-body-sm text-muted">
                Add this secret key to your authenticator app, then enter its 6-digit code.
              </p>
              <code className="block break-all rounded-lg bg-page p-3 text-body-sm text-ink">
                {totpSetup.secret}
              </code>
              <FormField id="admin-totp-code" label="Authenticator code">
                {(field) => (
                  <Input
                    {...field}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    inputMode="numeric"
                    maxLength={6}
                  />
                )}
              </FormField>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={totpBusy || totpCode.length !== 6}
                  onClick={() => void handleEnableTotp()}
                >
                  {totpBusy ? "Enabling…" : "Confirm and enable"}
                </Button>
                <Button
                  variant="secondary"
                  disabled={totpBusy}
                  onClick={() => {
                    void apiDelete("/auth/totp/setup").then(() => setTotpSetup(null));
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : totpEnabled ? (
            <div className="mt-4 space-y-4">
              <Badge variant="success">2FA Enabled</Badge>
              {recoveryCodes.length > 0 ? (
                <div className="rounded-xl border border-warning/40 bg-warning/5 p-4">
                  <p className="text-label-sm font-semibold text-ink">
                    Save these one-time recovery codes now:
                  </p>
                  <pre className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-body-sm text-ink">
                    {recoveryCodes.join("\n")}
                  </pre>
                  <Button
                    className="mt-3"
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopyRecoveryCodes()}
                  >
                    Copy &amp; hide codes
                  </Button>
                </div>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField id="admin-totp-disable-pw" label="Current password">
                  {(field) => (
                    <Input
                      {...field}
                      type="password"
                      value={totpPassword}
                      onChange={(e) => setTotpPassword(e.target.value)}
                    />
                  )}
                </FormField>
                <FormField id="admin-totp-disable-code" label="6-digit or recovery code">
                  {(field) => (
                    <Input
                      {...field}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                    />
                  )}
                </FormField>
              </div>
              <Button
                variant="secondary"
                disabled={totpBusy || !totpPassword || !totpCode}
                onClick={() => void handleDisableTotp()}
              >
                {totpBusy ? "Disabling…" : "Disable two-factor authentication"}
              </Button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <FormField id="admin-totp-start-pw" label="Confirm current password">
                {(field) => (
                  <Input
                    {...field}
                    type="password"
                    value={totpPassword}
                    onChange={(e) => setTotpPassword(e.target.value)}
                  />
                )}
              </FormField>
              <Button
                disabled={totpBusy || !totpPassword}
                onClick={() => void handleStartTotpSetup()}
              >
                {totpBusy ? "Starting…" : "Set up authenticator"}
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Card padding="md" className="rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-h3 font-semibold">Active Sessions ({sessions.length})</h2>
            <p className="mt-0.5 text-body-sm text-muted">
              Devices currently signed in to your {user.role} account.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={signingOutAll}
            onClick={() => void handleLogoutAll()}
          >
            <LogOut aria-hidden="true" className="size-4" />
            {signingOutAll ? "Signing out…" : "Sign out all devices"}
          </Button>
        </div>

        <ul className="mt-4 divide-y divide-line">
          {sessionsLoading ? (
            <li className="py-4 text-body-sm text-muted">Loading active sessions…</li>
          ) : sessions.length === 0 ? (
            <li className="py-4 text-body-sm text-muted">No active sessions found.</li>
          ) : (
            sessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="break-all text-label-md text-ink">
                    {session.userAgent || "Browser session"}
                    {session.current ? (
                      <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                        Current device
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    IP {session.ip || "Unavailable"} · Last active{" "}
                    {`${new Date(session.lastUsedAt).toISOString().replace("T", " ").slice(0, 19)} UTC`}
                  </p>
                </div>
                <Button
                  variant="tertiary"
                  size="sm"
                  disabled={revokingSessionId === session.id}
                  onClick={() => void handleRevokeSession(session)}
                >
                  <LogOut aria-hidden="true" className="size-4" />
                  {revokingSessionId === session.id ? "Signing out…" : "Revoke"}
                </Button>
              </li>
            ))
          )}
        </ul>
      </Card>
    </div>
  );
}
