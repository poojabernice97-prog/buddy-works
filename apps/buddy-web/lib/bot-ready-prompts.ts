import type { CoworkerId } from "@buddy/lib/coworkers/definitions";

export type BotReadyPrompt = {
  label: string;
  prompt: string;
};

export const BOT_READY_PROMPTS: Record<
  Exclude<CoworkerId, "buddy">,
  BotReadyPrompt[]
> = {
  hermes: [
    {
      label: "Run morning check-in",
      prompt:
        "Run a morning portfolio check-in: two or three strategic questions only — no status dump.",
    },
    {
      label: "Draft team status nudge",
      prompt:
        "Draft a short stakeholder nudge for an overdue dependency — no send, draft only.",
    },
    {
      label: "Summarize overdue updates",
      prompt:
        "Summarize which portfolio updates are overdue and what I should ask owners for this week.",
    },
    {
      label: "Prep weekly stakeholder digest",
      prompt:
        "Prep a concise weekly stakeholder digest from my portfolio memory — risks, decisions, and asks.",
    },
  ],
  athena: [
    {
      label: "Draft a trade-off decision brief",
      prompt:
        "Build a trade-off brief for a decision I'm facing — options, what each trades away, and tripwires.",
    },
    {
      label: "Compare two architecture options",
      prompt:
        "Compare two architecture options I'm weighing — trade-offs, risks, and what we'd defer with each.",
    },
    {
      label: "Prep exec review talking points",
      prompt:
        "Prep exec review talking points using portfolio memory — key risks, open decisions, and confidence gaps.",
    },
    {
      label: "Challenge my launch plan",
      prompt:
        "Challenge my launch plan: assumptions, missing tripwires, and what would make me pause the date.",
    },
  ],
  hercules: [
    {
      label: "Triage open risks & blockers",
      prompt:
        "Triage open RAID risks and blockers across my projects — owners, severity, and next actions.",
    },
    {
      label: "Extract actions from a transcript",
      prompt:
        "I will paste or reference a meeting transcript — extract action items and RAID candidates.",
    },
    {
      label: "Audit stale RAID items",
      prompt:
        "Audit stale RAID items in my portfolio — what's aged out, orphaned, or missing owners.",
    },
    {
      label: "Spot cross-team dependencies",
      prompt:
        "Spot cross-team dependencies from my RAID and project memory — hidden coupling and escalation paths.",
    },
  ],
};