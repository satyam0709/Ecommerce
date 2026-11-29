"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { apiPost, errorMessage } from "@/lib/api";
export default function ForgotPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const handleRequestCode = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await apiPost("/auth/forgot-password", { email });
      setStep("reset");
      toast({
        title: "Code sent",
        description: "Check your email for the password reset code.",
        variant: "success",
      });
    } catch (cause) {
      toast({ title: "Could not send code", description: errorMessage(cause), variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };
  const handleReset = async (event) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }
    setPasswordError("");
    setSubmitting(true);
    try {
      await apiPost("/auth/reset-password", { email, otp, newPassword });
      toast({
        title: "Password updated",
        description: "Please sign in with your new password.",
        variant: "success",
      });
      router.push("/login");
    } catch (cause) {
      toast({
        title: "Could not reset password",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Container className="py-16">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Account recovery</p>
          <h1 className="mt-2 text-h1 font-medium tracking-tight">Reset your password</h1>
          <p className="mt-3 text-body text-muted">
            {step === "email"
              ? "We will email you a verification code."
              : "Enter the code from your email and choose a new password."}
          </p>
        </div>

        <Card padding="lg">
          {step === "email" ? (
            <form className="space-y-5" onSubmit={(event) => void handleRequestCode(event)}>
              <FormField id="forgot-email" label="Email" required>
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
              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? "Sending…" : "Send reset code"}
              </Button>
            </form>
          ) : (
            <form className="space-y-5" onSubmit={(event) => void handleReset(event)}>
              <FormField id="reset-email" label="Email" required>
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
              <FormField id="reset-otp" label="Reset code" required>
                {(field) => (
                  <Input
                    {...field}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                    required
                  />
                )}
              </FormField>
              <FormField
                id="reset-password"
                label="New password"
                hint="At least 8 characters"
                required
              >
                {(field) => (
                  <Input
                    {...field}
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    minLength={8}
                    required
                  />
                )}
              </FormField>
              <FormField
                id="reset-confirm"
                label="Confirm new password"
                error={passwordError}
                required
              >
                {(field) => (
                  <Input
                    {...field}
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                  />
                )}
              </FormField>
              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? "Updating…" : "Update password"}
              </Button>
              <button
                type="button"
                onClick={() => setStep("email")}
                className="w-full text-center text-body-sm text-muted underline underline-offset-4"
              >
                Use a different email
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-body-sm text-muted">
            Remembered it?{" "}
            <Link href="/login" className="text-accent underline underline-offset-4">
              Back to sign in
            </Link>
          </p>
        </Card>
      </div>
    </Container>
  );
}
