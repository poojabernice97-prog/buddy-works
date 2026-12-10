import { CoworkerAvatar } from "@/components/coworker-avatar";
import { GoogleSignInButton } from "@/components/google-sign-in";
import { PortfolioHealthCard, ScheduleVarianceCard } from "@/components/portfolio-charts";
import { SAMPLE_PORTFOLIO } from "@/lib/analytics/sample-data";
import Link from "next/link";

const SUB_AGENTS = [
  {
    id: "hermes" as const,
    name: "Hermes",
    role: "Check-ins",
    detail: "Morning portfolio questions and stakeholder nudges, drafted for you to send.",
  },
  {
    id: "athena" as const,
    name: "Athena",
    role: "Strategy",
    detail: "Trade-offs, tripwires, and steering prep when a plan needs a harder look.",
  },
  {
    id: "hercules" as const,
    name: "Hercules",
    role: "RAID",
    detail: "Blockers, transcripts, and the action list hiding inside the meeting notes.",
  },
];

export function LandingPage() {
  const projects = SAMPLE_PORTFOLIO.projects;
  const onTrack = projects.filter((p) => p.status === "on-track").length;

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-canvas text-ink">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-grid opacity-70"
        style={{
          maskImage: "linear-gradient(to bottom, #000 30%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, #000 30%, transparent 100%)",
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -top-24 right-[-10%] h-[420px] w-[520px] rounded-full opacity-80 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(139,92,246,0.28), transparent 68%)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute top-40 left-[-12%] h-[360px] w-[420px] rounded-full opacity-70 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(59,130,246,0.2), transparent 68%)" }}
        aria-hidden
      />

      <header className="relative mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <BrandLockup />
        <nav className="flex items-center gap-2">
          <Link href="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">
            Sign in
          </Link>
          <Link href="/login" className="btn btn-primary btn-sm">
            Continue with Google
          </Link>
        </nav>
      </header>

      <main className="relative mx-auto w-full max-w-6xl px-5 pt-10 pb-20 sm:px-8 sm:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
          <div className="max-w-xl">
            <p className="badge badge-brand">
              <CoworkerAvatar id="buddy" size={16} />
              AI program management for TPMs
            </p>
            <h1 className="mt-5 text-[40px] leading-[1.05] font-semibold tracking-[-0.035em] text-ink sm:text-[52px]">
              See the portfolio.
              <span className="text-gradient block">Send the ask yourself.</span>
            </h1>
            <p className="mt-5 max-w-md text-[16px] leading-relaxed text-ink-muted">
              Buddy is the assistant that holds portfolio health, risks, and stakeholder drafts in one place.
              Hermes, Athena, and Hercules handle check-ins, strategy, and RAID — and nothing leaves without you.
            </p>
            <div className="mt-8 flex max-w-sm flex-col gap-3">
              <GoogleSignInButton />
              <p className="text-center text-[12px] text-ink-subtle">
                Google sign-in · drafts never auto-send
              </p>
            </div>
            <dl className="mt-10 grid grid-cols-3 gap-3 border-t border-line pt-6">
              <Stat value={String(projects.length)} label="Sample projects" />
              <Stat value={String(onTrack)} label="On track" />
              <Stat value="0" label="Messages auto-sent" />
            </dl>
          </div>

          <div className="relative min-w-0">
            <div className="card overflow-hidden shadow-raised">
              <div className="flex items-center gap-3 border-b border-line bg-white/80 px-4 py-3">
                <span className="flex gap-1.5" aria-hidden>
                  <span className="h-2.5 w-2.5 rounded-full bg-[#fecdd3]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#fde68a]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#a7f3d0]" />
                </span>
                <span className="text-[12px] font-medium text-ink-muted">Portfolio overview</span>
                <span className="badge badge-brand ml-auto">Sample data</span>
              </div>
              <div className="grid items-start gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                <div className="rounded-xl border border-line bg-surface-muted/60 p-3">
                  <p className="mb-2 text-[13px] font-semibold text-ink">Portfolio health</p>
                  <PortfolioHealthCard projects={projects} compact />
                </div>
                <div className="hidden min-[520px]:block [&>section]:shadow-none">
                  <ScheduleVarianceCard projects={projects} />
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-[12px] text-ink-subtle">
              A preview of the home dashboard. Your workspace replaces sample data once projects are added.
            </p>
          </div>
        </div>

        <section className="mt-20" aria-labelledby="sub-agents-heading">
          <div className="max-w-xl">
            <p className="eyebrow">Sub-agents</p>
            <h2 id="sub-agents-heading" className="mt-2 text-[28px] font-semibold tracking-tight">
              Specialists on a rail, not another inbox
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">
              Drag a sub-agent into the center to open its workspace. Switch anytime. Memory, pushback, and uploads stay with the conversation.
            </p>
          </div>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {SUB_AGENTS.map((agent) => (
              <li key={agent.id} className="card p-5">
                <div className="flex items-center gap-3">
                  <CoworkerAvatar id={agent.id} size={40} />
                  <div>
                    <p className="text-[15px] font-semibold">{agent.name}</p>
                    <p className="text-[12px] text-brand-700">{agent.role}</p>
                  </div>
                </div>
                <p className="mt-4 text-[13px] leading-relaxed text-ink-muted">{agent.detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="card mt-16 flex flex-col items-start justify-between gap-6 bg-gradient-to-br from-brand-50 to-white px-6 py-8 sm:flex-row sm:items-center sm:px-8">
          <div>
            <h2 className="text-[22px] font-semibold tracking-tight">Open the portfolio</h2>
            <p className="mt-1 max-w-md text-[14px] text-ink-muted">
              Sign in with Google. Buddy remembers projects, RAID items, and how hard you like it to push back.
            </p>
          </div>
          <GoogleSignInButton className="w-full sm:w-auto sm:min-w-[240px]" />
        </section>
      </main>
    </div>
  );
}

function BrandLockup() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-lg">
      <CoworkerAvatar id="buddy" size={28} />
      <span className="text-[15px] font-semibold tracking-tight">Buddy</span>
    </Link>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dt className="text-[11px] text-ink-muted">{label}</dt>
      <dd className="mt-1 text-[20px] font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}
