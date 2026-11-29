import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <Suspense
      fallback={<div className="py-24 text-center text-body text-muted">Loading sign in…</div>}
    >
      <LoginForm />
    </Suspense>
  );
}
