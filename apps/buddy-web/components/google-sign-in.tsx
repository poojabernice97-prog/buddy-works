"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useState } from "react";

type Props = {
  next?: string;
  label?: string;
  className?: string;
};

export function GoogleSignInButton({
  next = "/",
  label = "Continue with Google",
  className = "",
}: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signInWithGoogle() {
    setPending(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const safeNext = next.startsWith("/") ? next : "/";
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthError) throw oauthError;
    } catch {
      setError("Google sign-in couldn't start. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        className="btn btn-primary btn-lg w-full"
        onClick={() => void signInWithGoogle()}
        disabled={pending}
      >
        <GoogleMark />
        {pending ? "Redirecting…" : label}
      </button>
      {error ? (
        <p className="mt-2 text-center text-[12px] text-[#be123c]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function GoogleMark() {
  return (
    <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white">
      <svg width="12" height="12" viewBox="0 0 18 18" aria-hidden>
        <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
        <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
        <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.05l3.01-2.33Z" />
        <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z" />
      </svg>
    </span>
  );
}
