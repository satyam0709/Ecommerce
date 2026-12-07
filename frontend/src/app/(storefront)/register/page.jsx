import { Suspense } from "react";
import { SignupForm } from "@/components/auth/SignupForm";

export default function SignupPage() {
  return (
    <Suspense
      fallback={<div className="py-24 text-center text-body text-muted">Loading sign up…</div>}
    >
      <SignupForm />
    </Suspense>
  );
}
