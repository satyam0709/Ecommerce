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
import { apiList, apiPatch, errorMessage } from "@/lib/api";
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
  const { user, ready, refresh, logout } = useAuth();
  const { wishlist } = useShop();
  const { toast } = useToast();
  const [orderCount, setOrderCount] = useState(0);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [saving, setSaving] = useState(false);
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
  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Your space</p>
            <h1 className="mt-2 text-h1 font-medium tracking-tight">Hello, {user.name}</h1>
            <p className="mt-2 text-body text-muted">{user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            {user.isVerified ? (
              <Badge variant="success">Verified</Badge>
            ) : (
              <Badge variant="outline">Email not verified</Badge>
            )}
            <Button variant="secondary" size="sm" onClick={() => void handleLogout()}>
              <LogOut aria-hidden="true" className="size-4" />
              Sign out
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
      </Container>
    </div>
  );
}
