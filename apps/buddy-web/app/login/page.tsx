"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

function LoginForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const error = searchParams.get("error");
  const next = searchParams.get("next") ?? "/";

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
  void supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        router.replace(next.startsWith("/") ? next : "/");
      }
    });
  }, [next, router]);

  async function signInWithGoogle() {
    const supabase = createSupabaseBrowserClient();
    const safeNext = next.startsWith("/") ? next : "/";
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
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