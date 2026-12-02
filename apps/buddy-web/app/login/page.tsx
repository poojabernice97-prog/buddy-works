"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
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
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7F8] px-4">
      <div className="w-full max-w-[400px] rounded-2xl border border-[#E5E7EB] bg-white px-8 py-10 text-center shadow-sm">
        <div className="mb-4 flex justify-center">
          <CoworkerAvatar id="buddy" size={56} />
        </div>
        <h1 className="text-[22px] font-semibold text-[#111827]">Buddy</h1>
        <p className="mt-2 text-[14px] text-[#6B7280]">
          Program management partner — sign in to continue.
        </p>
        {error ? (
          <p className="mt-3 text-[13px] text-[#B91C1C]">Sign-in failed. Try again.</p>
        ) : null}
        <button
          type="button"
          className="mt-8 w-full rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-[14px] font-semibold text-[#111827] shadow-sm hover:bg-[#F7F7F8]"
          onClick={() => void signInWithGoogle()}
        >
          Continue with Google
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-[#6B7280]">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}