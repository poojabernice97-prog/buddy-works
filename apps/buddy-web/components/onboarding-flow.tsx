"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import {
  isLastStep,
  nextStepIndex,
  ONBOARDING_STEP_COUNT,
  ONBOARDING_STEP_IDS,
  prevStepIndex,
  stepProgress,
  type OnboardingStepId,
} from "@/lib/onboarding";
import { useEffect, useId, useRef, useState } from "react";

type PushbackLevel = "gentle" | "standard" | "tough";

type Props = {
  open: boolean;
  pushback: PushbackLevel;
  onPushbackChange: (level: PushbackLevel) => void;
  onComplete: (skipped: boolean) => void;
};

const STEP_COPY: Record<OnboardingStepId, { kicker: string; title: string; body: string }> = {
  welcome: {
    kicker: "Welcome",
    title: "Buddy keeps the portfolio in one place",
    body: "Buddy is your AI program-management assistant. It watches portfolio health, drills into risks, and drafts the stakeholder note — while you stay the one who sends it.",
  },
  "sub-agents": {
    kicker: "Your team",
    title: "Three sub-agents, one rail",
    body: "Hermes, Athena, and Hercules live in the rail. Click one, or drag it into the center of the screen, to open a full workspace.",
  },
  drafts: {
    kicker: "Drafts",
    title: "Nothing sends unless you do",
    body: "Risk and blocker actions open a draft. You can edit it, copy it, or open your email or Slack app. Buddy never sends a message on its own.",
  },
  pushback: {
    kicker: "Pushback",
    title: "How hard should Buddy push back?",
    body: "When a plan is vague, Buddy challenges it. Pick the tone you want — you can change it anytime from a sub-agent workspace.",
  },
  ready: {
    kicker: "You're set",
    title: "The sample portfolio is ready",
    body: "Until you add projects, the dashboard shows sample data, clearly labeled. Start a chat, open a sub-agent, or click a metric to drill in.",
  },
};

const SUB_AGENTS: { id: "hermes" | "athena" | "hercules"; name: string; blurb: string }[] = [
  { id: "hermes", name: "Hermes", blurb: "Check-ins and stakeholder follow-ups" },
  { id: "athena", name: "Athena", blurb: "Strategy, trade-offs, and steering prep" },
  { id: "hercules", name: "Hercules", blurb: "RAID logs, blockers, and transcripts" },
];

const PUSHBACK_OPTIONS: { id: PushbackLevel; label: string; detail: string }[] = [
  { id: "gentle", label: "Gentle", detail: "Questions, lightly. Flags gaps without pressing." },
  { id: "standard", label: "Standard", detail: "Balanced. Challenges weak plans, then helps." },
  { id: "tough", label: "Tough", detail: "Direct. Won't let a vague commitment slide." },
];

export function OnboardingFlow({ open, pushback, onPushbackChange, onComplete }: Props) {
  const [step, setStep] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const stepId = ONBOARDING_STEP_IDS[step];
  const copy = STEP_COPY[stepId];

  useEffect(() => {
    if (!open) return;
    titleRef.current?.focus();
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onComplete(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onComplete]);

  if (!open) return null;

  const last = isLastStep(step);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6">
      <button
        type="button"
        className="scrim absolute inset-0 motion-safe:animate-fade-in"
        aria-label="Skip tour"
        onClick={() => onComplete(true)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="card relative flex max-h-[min(640px,calc(100dvh-1.5rem))] w-full max-w-[480px] flex-col overflow-hidden shadow-overlay motion-safe:animate-pop-in"
      >
        <div className="h-1 bg-brand-100" aria-hidden>
          <div
            className="h-full bg-gradient-to-r from-brand-600 to-[#3b82f6] transition-[width] duration-300"
            style={{ width: `${stepProgress(step) * 100}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-3 px-5 pt-4 sm:px-6">
          <p className="eyebrow">{copy.kicker}</p>
          <p className="text-[12px] font-medium text-ink-muted tabular-nums">
            Step {step + 1} of {ONBOARDING_STEP_COUNT}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-2 sm:px-6">
          <h2
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="text-[20px] font-semibold tracking-tight text-ink outline-none"
          >
            {copy.title}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">{copy.body}</p>
          <div className="mt-5">{renderStep(stepId, pushback, onPushbackChange)}</div>
        </div>
        <footer className="flex items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onComplete(true)}>
            Skip
          </button>
          <div className="flex items-center gap-1.5" aria-hidden>
            {ONBOARDING_STEP_IDS.map((id, i) => (
              <span
                key={id}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? "w-4 bg-brand-600" : i < step ? "w-1.5 bg-brand-300" : "w-1.5 bg-brand-100"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={step === 0}
              onClick={() => setStep((s) => prevStepIndex(s))}
            >
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                if (last) onComplete(false);
                else setStep((s) => nextStepIndex(s));
              }}
            >
              {last ? "Get started" : "Next"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

function renderStep(
  id: OnboardingStepId,
  pushback: PushbackLevel,
  onPushbackChange: (level: PushbackLevel) => void,
) {
  if (id === "welcome") {
    return (
      <ul className="grid grid-cols-3 gap-2">
        {[
          ["Health", "Status at a glance"],
          ["Drill-downs", "Risks you can act on"],
          ["Drafts", "Ready to copy, not send"],
        ].map(([title, detail]) => (
          <li key={title} className="rounded-xl border border-line bg-surface-muted px-3 py-3">
            <p className="text-[12px] font-semibold text-ink">{title}</p>
            <p className="mt-1 text-[11px] leading-snug text-ink-muted">{detail}</p>
          </li>
        ))}
      </ul>
    );
  }
  if (id === "sub-agents") {
    return (
      <ul className="space-y-2">
        {SUB_AGENTS.map((agent) => (
          <li key={agent.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
            <CoworkerAvatar id={agent.id} size={36} />
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-ink">{agent.name}</span>
              <span className="block truncate text-[12px] text-ink-muted">{agent.blurb}</span>
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (id === "drafts") {
    return (
      <div className="rounded-xl border border-line bg-surface-muted p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-semibold text-ink">Message draft</p>
          <span className="badge badge-brand">Not sent</span>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
          To: a.brooks@example.com
          <br />
          Subject: Decision needed — Enterprise SSO data retention
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="btn btn-primary btn-sm pointer-events-none">Open in email app</span>
          <span className="btn btn-secondary btn-sm pointer-events-none">Copy</span>
        </div>
      </div>
    );
  }
  if (id === "pushback") {
    return (
      <div role="radiogroup" aria-label="Pushback preference" className="space-y-2">
        {PUSHBACK_OPTIONS.map((option) => {
          const selected = pushback === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onPushbackChange(option.id)}
              className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left ${
                selected
                  ? "border-brand-500 bg-brand-50 shadow-[0_0_0_1px_var(--color-brand-500)]"
                  : "border-line bg-white hover:border-brand-200 hover:bg-brand-50/60"
              }`}
            >
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                  selected ? "border-brand-600 bg-brand-600" : "border-line-strong bg-white"
                }`}
                aria-hidden
              >
                {selected ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
              </span>
              <span>
                <span className="block text-[13px] font-semibold text-ink">{option.label}</span>
                <span className="mt-0.5 block text-[12px] text-ink-muted">{option.detail}</span>
              </span>
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-gradient-to-br from-brand-50 to-[#eff4ff] px-3 py-3">
      <CoworkerAvatar id="buddy" size={40} />
      <p className="text-[13px] leading-snug text-ink">
        Replay this anytime from <span className="font-semibold">Tour</span> in the header.
      </p>
    </div>
  );
}
