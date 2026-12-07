"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { notifyStorefrontSync } from "@/lib/realtime";
function VerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") ?? "";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/admin")
      ? rawNext
      : "";
  const { updateUser, refresh } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const handleVerify = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await apiPost("/auth/verify-email", { email, otp });
      updateUser({ isVerified: true });
      await refresh();
      notifyStorefrontSync("auth");
      toast({ title: "Email verified", variant: "success" });
      router.push(safeNext || "/account");
    } catch (cause) {
      toast({ title: "Verification failed", description: errorMessage(cause), variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };
  const handleResend = async () => {
    if (!email) {
      toast({ title: "Enter your email first", variant: "info" });
      return;
    }
    setResending(true);
    try {
      await apiPost("/auth/resend-otp", { email, purpose: "verify" });
      toast({ title: "A new code has been sent", variant: "success" });
    } catch (cause) {
      toast({ title: "Could not resend code", description: errorMessage(cause), variant: "error" });
    } finally {
      setResending(false);
    }
  };
  return (
    <Container className="py-16">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">One last step</p>
          <h1 className="mt-2 text-h1 font-medium tracking-tight">Verify your email</h1>
          <p className="mt-3 text-body text-muted">
            Enter the verification code we sent to your inbox.
          </p>
        </div>

        <Card padding="lg">
          <form className="space-y-5" onSubmit={(event) => void handleVerify(event)}>
            <FormField id="verify-email" label="Email" required>
              {(field) => (
                <Input
                  {...field}
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField
              id="verify-otp"
              label="Verification code"
              hint="The 6-digit code from your email"
              required
            >
              {(field) => (
                <Input
                  {...field}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                  className="tracking-[0.4em]"
                  required
                />
              )}
            </FormField>

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting ? "Verifying…" : "Verify email"}
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-body-sm text-muted">
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={resending}
              className="text-accent underline underline-offset-4 disabled:opacity-50"
            >
              {resending ? "Sending…" : "Resend code"}
            </button>
            <Link href="/login" className="text-accent underline underline-offset-4">
              Back to sign in
            </Link>
          </div>
        </Card>
      </div>
    </Container>
  );
}
export default function VerifyPage() {
  return (
    <Suspense
      fallback={<div className="py-24 text-center text-body text-muted">Loading verification…</div>}
    >
      <VerifyContent />
    </Suspense>
  );
}
