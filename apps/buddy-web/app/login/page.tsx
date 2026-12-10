"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import { GoogleSignInButton } from "@/components/google-sign-in";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

const POINTS = [
  { title: "Portfolio health", detail: "Status, schedule, and budget in one view." },
  { title: "Sub-agents", detail: "Hermes, Athena, and Hercules for the specialist work." },
  { title: "Drafts only", detail: "Email and Slack open in your apps. Buddy never sends." },
];

function LoginForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const error = searchParams.get("error");
  const next = searchParams.get("next") ?? "/";

  useEffect(() => {
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth
        .getUser()
        .then(({ data: { user } }) => {
          if (user) router.replace(next.startsWith("/") ? next : "/");
        })
        .catch(() => {});
    } catch {
      // Sign-in stays available when the browser client cannot be constructed.
    }
  }, [next, router]);

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[#1c1533] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(139,92,246,0.7), transparent 42%), radial-gradient(circle at 80% 70%, rgba(59,130,246,0.45), transparent 40%)",
          }}
          aria-hidden
        />
        <Link href="/" className="relative flex items-center gap-2.5">
          <CoworkerAvatar id="buddy" size={32} />
          <span className="text-[16px] font-semibold tracking-tight">Buddy</span>
        </Link>
        <div className="relative max-w-md">
          <h1 className="text-[36px] leading-[1.1] font-semibold tracking-[-0.03em]">
            The portfolio, the risk, and the draft — before the meeting.
          </h1>
          <ul className="mt-8 space-y-4">
            {POINTS.map((point) => (
              <li key={point.title} className="flex gap-3">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c4b5fd]" aria-hidden />
                <span>
                  <span className="block text-[14px] font-semibold">{point.title}</span>
                  <span className="block text-[13px] text-white/70">{point.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[12px] text-white/55">Drafts stay on your side of send.</p>
      </section>

      <section className="relative flex items-center justify-center bg-canvas px-5 py-12">
        <div
          className="pointer-events-none absolute inset-0 bg-grid opacity-60 lg:hidden"
          style={{
            maskImage: "linear-gradient(to bottom, #000, transparent 80%)",
            WebkitMaskImage: "linear-gradient(to bottom, #000, transparent 80%)",
          }}
          aria-hidden
        />
        <div className="relative w-full max-w-[400px]">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <CoworkerAvatar id="buddy" size={32} />
            <span className="text-[16px] font-semibold tracking-tight">Buddy</span>
          </Link>
          <div className="card px-6 py-8 shadow-raised sm:px-8">
            <p className="eyebrow">Sign in</p>
            <h2 className="mt-2 text-[24px] font-semibold tracking-tight">Continue to Buddy</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">
              One Google account for the dashboard, sub-agents, and the drafts you choose to send.
            </p>
            {error ? (
              <p className="mt-4 rounded-lg border border-[#fecdd3] bg-danger-soft px-3 py-2 text-[13px] text-[#be123c]" role="alert">
                Sign-in failed. Try again.
              </p>
            ) : null}
            <GoogleSignInButton next={next} className="mt-6" />
            <p className="mt-4 text-center text-[12px] text-ink-subtle">
              By continuing you sign in to your existing Buddy workspace.
            </p>
          </div>
          <p className="mt-6 text-center text-[13px] text-ink-muted">
            <Link href="/" className="font-medium text-brand-700 hover:underline">
              Back to the overview
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-canvas text-[14px] text-ink-muted">
          Loading…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
