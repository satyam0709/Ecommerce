"use client";
import { Heart, LogOut, MapPin, Package, RotateCcw, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { apiDelete, apiGet, apiList, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useShop } from "@/lib/shop";
const ACCOUNT_LINKS = [
  {
    href: "/account/orders",
    label: "Orders",
    description: "Track and review your purchases",
    icon: Package,
  },
  {
    href: "/account/addresses",
    label: "Addresses",
    description: "Manage your shipping addresses",
    icon: MapPin,
  },
  {
    href: "/account/returns",
    label: "Returns",
    description: "Follow your return requests",
    icon: RotateCcw,
  },
  { href: "/wishlist", label: "Wishlist", description: "Pieces you saved for later", icon: Heart },
];
export default function AccountPage() {
  const router = useRouter();
  const { user, ready, refresh, logout, logoutAll } = useAuth();
  const { wishlist } = useShop();
  const { toast } = useToast();
  const [orderCount, setOrderCount] = useState(0);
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
  const isAdminAccount = ["staff", "admin", "superadmin"].includes(user?.role);
  useEffect(() => {
    if (ready && !user) router.replace("/login?next=/account");
  }, [ready, user, router]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setName(user.name);
      setMobile(user.mobile ?? "");
    });
    return () => {
      active = false;
    };
  }, [user]);
  useEffect(() => {
    if (!ready || !user) return;
    let cancelled = false;
    void apiList("/orders?limit=1")
      .then((result) => {
        if (!cancelled) setOrderCount(result.total);
      })
      .catch(() => {
        if (!cancelled) setOrderCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, user]);
  useEffect(() => {
    if (!ready || !user) return;
    let active = true;
    setSessionsLoading(true);
    void apiList("/auth/sessions")
      .then(({ items }) => {
        if (active) setSessions(items);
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
  }, [ready, user, toast]);
  useEffect(() => {
    if (!ready || !isAdminAccount) return;
    let active = true;
    setTotpLoading(true);
    void apiGet("/auth/totp")
      .then((result) => {
        if (active) setTotpEnabled(result.enabled);
      })
      .catch((cause) => {
        if (active) {
          toast({
            title: "Could not load two-factor status",
            description: errorMessage(cause),
            variant: "error",
          });
        }
      })
      .finally(() => {
        if (active) setTotpLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ready, isAdminAccount, toast]);
  if (!ready) {
    return (
      <Container className="py-20 text-center text-body text-muted">
        Loading your account…
      </Container>
    );
  }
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
  const handleLogout = async () => {
    await logout();
    router.push("/");
  };
  const handleLogoutAll = async () => {
    setSigningOutAll(true);
    try {
      await logoutAll();
      router.replace("/");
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
        router.replace("/");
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
      setRecoveryCodes(result.recoveryCodes);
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
      if (!navigator.clipboard) {
        throw new Error("Clipboard access is unavailable in this browser");
      }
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
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Your space</p>
            <h1 className="mt-2 text-h1 font-medium tracking-tight">Hello, {user.name}</h1>
            <p className="mt-2 text-body text-muted">{user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {user.isVerified ? (
              <Badge variant="success">Verified</Badge>
            ) : (
              <Badge variant="outline">Email not verified</Badge>
            )}
            <Button variant="secondary" size="sm" onClick={() => void handleLogout()}>
              <LogOut aria-hidden="true" className="size-4" />
              Sign out
            </Button>
            <Button
              variant="tertiary"
              size="sm"
              disabled={signingOutAll}
              onClick={() => void handleLogoutAll()}
            >
              <LogOut aria-hidden="true" className="size-4" />
              {signingOutAll ? "Signing out…" : "Sign out all devices"}
            </Button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { label: "Orders", value: orderCount, href: "/account/orders" },
                { label: "Saved items", value: wishlist.length, href: "/wishlist" },
                {
                  label: "Addresses",
                  value: user.addresses?.length ?? 0,
                  href: "/account/addresses",
                },
              ].map((stat) => (
                <Link key={stat.label} href={stat.href} className="block">
                  <Card padding="md" className="h-full transition-colors hover:border-accent">
                    <p className="text-body-sm text-subtle">{stat.label}</p>
                    <p className="mt-2 text-h2 font-medium tabular-nums">{stat.value}</p>
                  </Card>
                </Link>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {ACCOUNT_LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <Link key={link.href} href={link.href}>
                    <Card
                      padding="md"
                      className="flex h-full items-start gap-4 transition-colors hover:border-accent"
                    >
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span>
                        <span className="block text-label-md font-medium text-ink">
                          {link.label}
                        </span>
                        <span className="mt-1 block text-body-sm text-muted">
                          {link.description}
                        </span>
                      </span>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>

          <Card padding="md" className="h-fit">
            <h2 className="text-h3">Profile details</h2>
            <form className="mt-5 space-y-4" onSubmit={(event) => void handleSaveProfile(event)}>
              <FormField id="profile-name" label="Full name" required>
                {(field) => (
                  <Input
                    {...field}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                )}
              </FormField>
              <FormField id="profile-email" label="Email">
                {(field) => <Input {...field} value={user.email} disabled />}
              </FormField>
              <FormField id="profile-mobile" label="Mobile">
                {(field) => (
                  <Input
                    {...field}
                    value={mobile}
                    onChange={(event) => setMobile(event.target.value)}
                  />
                )}
              </FormField>
              <Button type="submit" className="w-full" disabled={saving}>
                <Save aria-hidden="true" className="size-4" />
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </form>
            {!user.isVerified ? (
              <p className="mt-4 text-body-sm text-muted">
                Verify your email to complete your account.{" "}
                <Link
                  href={`/verify?email=${encodeURIComponent(user.email)}`}
                  className="text-accent underline underline-offset-4"
                >
                  Verify now
                </Link>
              </p>
            ) : null}
            <ButtonLink href="/shop" variant="tertiary" className="mt-4 w-full">
              Continue shopping
            </ButtonLink>
          </Card>
        </div>

        <Card padding="md" className="mt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-h3">Active devices</h2>
              <p className="mt-1 text-body-sm text-muted">
                Review devices signed in to your account and end sessions you no longer use.
              </p>
            </div>
            {sessionsLoading ? <span className="text-body-sm text-muted">Loading…</span> : null}
          </div>
          <ul className="mt-4 divide-y divide-line">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="break-all text-label-md text-ink">
                    {session.userAgent || "Unknown device"}
                    {session.current ? (
                      <span className="ml-2 text-label-sm text-accent">Current device</span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-body-sm text-muted">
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
                  {revokingSessionId === session.id ? "Signing out…" : "Sign out"}
                </Button>
              </li>
            ))}
            {!sessionsLoading && sessions.length === 0 ? (
              <li className="py-4 text-body-sm text-muted">No active devices found.</li>
            ) : null}
          </ul>
        </Card>
        {isAdminAccount ? (
          <Card padding="md" className="mt-6">
            <h2 className="text-h3">Admin two-factor authentication</h2>
            <p className="mt-2 text-body-sm text-muted">
              Protect admin sign-in with a time-based authenticator code. Save recovery codes
              somewhere secure; each code works once.
            </p>
            {totpLoading ? (
              <p className="mt-4 text-body-sm text-muted">Checking two-factor status…</p>
            ) : totpSetup ? (
              <div className="mt-5 space-y-4">
                <p className="text-body-sm text-muted">
                  Add this key to your authenticator app, then enter its current six-digit code.
                  Setup expires at {new Date(totpSetup.expiresAt).toLocaleTimeString()}.
                </p>
                <code className="block break-all rounded-md bg-page p-3 text-body-sm text-ink">
                  {totpSetup.secret}
                </code>
                <FormField id="totp-enable-code" label="Authenticator code">
                  {(field) => (
                    <Input
                      {...field}
                      value={totpCode}
                      onChange={(event) => setTotpCode(event.target.value)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                    />
                  )}
                </FormField>
                <div className="flex flex-wrap gap-3">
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
                      void apiDelete("/auth/totp/setup")
                        .then(() => setTotpSetup(null))
                        .catch((cause) =>
                          toast({
                            title: "Could not cancel setup",
                            description: errorMessage(cause),
                            variant: "error",
                          }),
                        );
                    }}
                  >
                    Cancel setup
                  </Button>
                </div>
              </div>
            ) : totpEnabled ? (
              <div className="mt-5 space-y-4">
                <Badge variant="success">Enabled</Badge>
                {recoveryCodes.length ? (
                  <div className="rounded-md border border-warning/40 bg-warning/5 p-4">
                    <p className="text-label-md text-ink">
                      Save these recovery codes now. They will not be shown again.
                    </p>
                    <pre className="mt-3 grid grid-cols-2 gap-2 whitespace-pre-wrap font-mono text-body-sm text-ink">
                      {recoveryCodes.join("\n")}
                    </pre>
                    <Button
                      className="mt-3"
                      variant="secondary"
                      onClick={() => void handleCopyRecoveryCodes()}
                    >
                      Copy and hide recovery codes
                    </Button>
                  </div>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id="totp-disable-password" label="Current password">
                    {(field) => (
                      <Input
                        {...field}
                        type="password"
                        autoComplete="current-password"
                        value={totpPassword}
                        onChange={(event) => setTotpPassword(event.target.value)}
                      />
                    )}
                  </FormField>
                  <FormField id="totp-disable-code" label="Authenticator or recovery code">
                    {(field) => (
                      <Input
                        {...field}
                        value={totpCode}
                        onChange={(event) => setTotpCode(event.target.value)}
                        autoComplete="one-time-code"
                        autoCapitalize="characters"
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
              <div className="mt-5 flex flex-wrap items-end gap-3">
                <FormField id="totp-setup-password" label="Confirm current password">
                  {(field) => (
                    <Input
                      {...field}
                      type="password"
                      autoComplete="current-password"
                      value={totpPassword}
                      onChange={(event) => setTotpPassword(event.target.value)}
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
        ) : null}
      </Container>
    </div>
  );
}
