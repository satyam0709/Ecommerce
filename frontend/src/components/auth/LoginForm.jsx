"use client";

import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthShell } from "@/components/auth/AuthShell";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { FormError } from "@/components/ui/FormError";
import { FormField } from "@/components/ui/FormField";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedNext = searchParams.get("next") || "/account";
  const next =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/account";
  const { login } = useAuth();
  const [values, setValues] = useState({ identifier: "", password: "" });
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (event) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  const goNext = (user) =>
    router.push(["admin", "staff", "superadmin"].includes(user?.role) ? "/admin" : next);

  async function handleSubmit(event) {
    event.preventDefault();
    const validation = {};
    if (!values.identifier.trim()) validation.identifier = "Enter your email or mobile number.";
    if (!values.password) validation.password = "Enter your password.";
    setErrors(validation);
    setFormError("");
    if (Object.keys(validation).length) return;

    setSubmitting(true);
    try {
      const user = await login(values.identifier.trim(), values.password, remember);
      goNext(user);
    } catch (cause) {
      setFormError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      footer={
        <>
          New here?{" "}
          <Link
            href="/register"
            className="ml-1 font-semibold tracking-[0.08em] text-accent uppercase underline-offset-4 hover:underline"
          >
            Sign up
          </Link>
        </>
      }
    >
      <SocialAuthButtons actionLabel="Login" onSuccess={goNext} />

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormError message={formError} />

        <FormField id="login-identifier" label="Email or mobile" error={errors.identifier}>
          {(a11y) => (
            <AuthInput
              {...a11y}
              icon={Mail}
              type="text"
              name="identifier"
              autoComplete="username"
              placeholder="Email or mobile number"
              value={values.identifier}
              onChange={set("identifier")}
            />
          )}
        </FormField>

        <FormField id="login-password" label="Password" error={errors.password}>
          {(a11y) => (
            <AuthInput
              {...a11y}
              icon={Lock}
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder="Password"
              value={values.password}
              onChange={set("password")}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="inline-flex size-9 items-center justify-center rounded-full text-subtle transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="size-[18px]" />
                  ) : (
                    <Eye aria-hidden="true" className="size-[18px]" />
                  )}
                </button>
              }
            />
          )}
        </FormField>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox
            label="Remember me"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <Link
            href="/forgot-password"
            className="text-body text-accent underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="mx-auto h-14 w-full text-label-lg tracking-[0.25em] uppercase sm:w-3/5"
        >
          {submitting ? "Logging in…" : "Login"}
        </Button>
      </form>
    </AuthShell>
  );
}
