"use client";

import { Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AuthCheckbox } from "@/components/auth/AuthCheckbox";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthShell } from "@/components/auth/AuthShell";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/FormError";
import { FormField } from "@/components/ui/FormField";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") ?? "";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/admin")
      ? rawNext
      : "";
  const { register } = useAuth();
  const [values, setValues] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
    terms: false,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (event) =>
    setValues((current) => ({
      ...current,
      [key]: event.target.type === "checkbox" ? event.target.checked : event.target.value,
    }));

  const goNext = (user) =>
    router.push(
      ["admin", "staff", "superadmin"].includes(user?.role)
        ? "/admin"
        : safeNext || "/account",
    );

  async function handleSubmit(event) {
    event.preventDefault();
    const next = {};
    if (!values.name.trim()) next.name = "Enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(values.email)) next.email = "Enter a valid email address.";
    if (values.mobile.trim() && !/^[+\d][\d\s-]{7,14}$/.test(values.mobile.trim())) {
      next.mobile = "Enter a valid mobile number.";
    }
    if (values.password.length < 8) next.password = "Use at least 8 characters.";
    if (!values.terms) next.terms = "Accept the terms to continue.";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      await register({
        name: values.name.trim(),
        email: values.email.trim(),
        mobile: values.mobile.trim() || undefined,
        password: values.password,
      });
      const verifyQuery = new URLSearchParams({ email: values.email.trim() });
      if (safeNext) {
        verifyQuery.set("next", safeNext);
      }
      router.push(`/verify?${verifyQuery.toString()}`);
    } catch (cause) {
      setFormError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      footer={
        <>
          Already have an account?{" "}
          <Link
            href={safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : "/login"}
            className="ml-1 font-semibold tracking-[0.08em] text-accent uppercase hover:underline underline-offset-4"
          >
            Login
          </Link>
        </>
      }
    >
      <SocialAuthButtons actionLabel="Sign up" onSuccess={goNext} />

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormError message={formError} />

        <FormField id="signup-name" label="Name" error={errors.name}>
          {(a11y) => (
            <AuthInput
              {...a11y}
              icon={User}
              name="name"
              autoComplete="name"
              placeholder="Name"
              value={values.name}
              onChange={set("name")}
            />
          )}
        </FormField>

        <FormField id="signup-email" label="Email" error={errors.email}>
          {(a11y) => (
            <AuthInput
              {...a11y}
              icon={Mail}
              type="email"
              name="email"
              autoComplete="email"
              placeholder="Email"
              value={values.email}
              onChange={set("email")}
            />
          )}
        </FormField>

        <FormField id="signup-mobile" label="Mobile number (optional)" error={errors.mobile}>
          {(a11y) => (
            <AuthInput
              {...a11y}
              icon={Phone}
              type="tel"
              name="mobile"
              autoComplete="tel"
              placeholder="Mobile number"
              value={values.mobile}
              onChange={set("mobile")}
            />
          )}
        </FormField>

        <FormField id="signup-password" label="Password" error={errors.password}>
          {(a11y) => (
            <AuthInput
              {...a11y}
              icon={Lock}
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="new-password"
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

        <AuthCheckbox
          id="signup-terms"
          checked={values.terms}
          onChange={set("terms")}
          error={errors.terms}
        >
          I agree to the{" "}
          <Link
            href="/pages/terms-and-conditions"
            className="text-accent underline-offset-4 hover:underline"
          >
            terms and conditions
          </Link>{" "}
          while signing up
        </AuthCheckbox>

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="mx-auto h-14 w-full text-label-lg tracking-[0.25em] uppercase sm:w-3/5"
        >
          {submitting ? "Signing up…" : "Sign up"}
        </Button>
      </form>
    </AuthShell>
  );
}
