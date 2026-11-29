"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils/cn";

const visualClass =
  "flex h-12 w-full items-center justify-between gap-2 rounded-full border border-tan bg-surface px-5 text-label-sm tracking-[0.08em] text-accent uppercase transition-colors";

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="size-5 shrink-0 text-tan"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinecap="butt"
    >
      <path d="M20 7.5A9 9 0 1 0 21 12h-8" />
    </svg>
  );
}

/*
 * Google only lets us render its own button, so we keep the official button
 * (invisible) stretched over our styled button. Clicking hits Google's button.
 */
function GoogleSlot({ label, onSuccess }) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const { googleLogin } = useAuth();
  const { toast } = useToast();
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const successRef = useRef(onSuccess);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    successRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    if (!ready || !clientId || !buttonRef.current || !window.google?.accounts?.id) {
      return;
    }
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async ({ credential }) => {
        if (!credential) {
          toast({
            title: "Google sign-in failed",
            description: "No credential was returned.",
            variant: "error",
          });
          return;
        }
        setBusy(true);
        try {
          const user = await googleLogin({ idToken: credential });
          successRef.current?.(user);
        } catch (cause) {
          toast({
            title: "Google sign-in failed",
            description: errorMessage(cause),
            variant: "error",
          });
        } finally {
          setBusy(false);
        }
      },
    });
    const width = Math.min(400, Math.max(200, Math.round(wrapRef.current?.offsetWidth ?? 250)));
    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "pill",
      width,
    });
  }, [ready, clientId, googleLogin, toast]);

  if (!clientId) {
    return null;
  }

  return (
    <div ref={wrapRef} className="group relative" aria-busy={busy}>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div
        aria-hidden="true"
        className={cn(
          visualClass,
          "group-hover:border-accent group-hover:bg-accent-soft",
          busy && "opacity-50",
        )}
      >
        {label}
        <GoogleIcon />
      </div>
      {/* Real Google button, invisible, on top */}
      <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden opacity-[0.01]">
        <div ref={buttonRef} style={{ transform: "scaleY(1.2)" }} />
      </div>
    </div>
  );
}

export function SocialAuthButtons({ actionLabel = "Sign up", onSuccess }) {
  if (!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
    return null;
  }
  return (
    <div className="mb-8">
      <GoogleSlot label={`${actionLabel} with Gmail`} onSuccess={onSuccess} />
    </div>
  );
}
