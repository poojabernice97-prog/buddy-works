"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function LoginForm() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");

  async function signInWithGoogle() {
    const supabase = createSupabaseBrowserClient();
    const redirectTo = `${window.location.origin}/auth/callback`;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Buddy</h1>
        <p className="muted">Program management partner — sign in to continue.</p>
        {error ? <p className="error">Sign-in failed. Try again.</p> : null}
        <p style={{ marginTop: "1.5rem" }}>
          <button type="button" className="btn" onClick={() => void signInWithGoogle()}>
            Continue with Google
          </button>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="login-page muted">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}