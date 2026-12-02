import type { CoworkerId } from "@buddy/lib/coworkers/definitions";

export type PromptCategory = "all" | "checkins" | "raid" | "strategy";

export type QuickPromptCard = {
  id: string;
  category: PromptCategory;
  title: string;
  description: string;
  prompt: string;
  coworkerId: CoworkerId;
};

export const PROMPT_TABS: { id: PromptCategory; label: string }[] = [
  { id: "all", label: "All Prompts" },
  { id: "checkins", label: "Check-ins" },
  { id: "raid", label: "RAID & Risks" },
  { id: "strategy", label: "Strategy" },
];

export const QUICK_PROMPTS: QuickPromptCard[] = [
  {
    id: "first-project",
    category: "all",
    title: "Add my first project",
    description: "Name, goal, and a sensible hybrid plan with light pushback.",
    prompt:
      "Help me add my first project to the portfolio: ask for name, goal, and a sensible hybrid approach.",
    coworkerId: "buddy",
  },
  {
    id: "morning-checkin",
    category: "checkins",
    title: "Morning check-in",
    description: "Two or three strategic questions — not a status dump.",
    prompt:
      "Run a morning portfolio check-in: two or three strategic questions only — no status dump.",
    coworkerId: "hermes",
  },
  {
    id: "raid-log",
    category: "raid",
    title: "Log a RAID item",
    description: "Capture risks, actions, issues, or decisions with context.",
    prompt:
      "I want to log a RAID item — ask which project and walk me through it with pushback first.",
    coworkerId: "hercules",
  },
  {
    id: "tradeoff",
    category: "strategy",
    title: "Trade-off brief",
    description: "Options, what each trades away, and tripwires.",
    prompt:
      "Build a trade-off brief for a decision I'm facing — options, what each trades away, and tripwires.",
    coworkerId: "athena",
  },
  {
    id: "stakeholder-nudge",
    category: "checkins",
    title: "Stakeholder nudge",
    description: "Short draft for an overdue dependency — no send.",
    prompt:
      "Draft a short stakeholder nudge for an overdue dependency — no send, draft only.",
    coworkerId: "hermes",
  },
  {
    id: "meeting-prep",
    category: "strategy",
    title: "Steering prep",
    description: "Key risks and open decisions from portfolio memory.",
    prompt:
      "Prep me for an upcoming steering meeting using my portfolio memory — key risks and open decisions.",
    coworkerId: "athena",
  },
  {
    id: "transcript",
    category: "raid",
    title: "Transcript → actions",
    description: "What to extract once a meeting file is uploaded.",
    prompt:
      "I'll upload a transcript next — tell me what RAID and action items to look for once it's in memory.",
    coworkerId: "hercules",
  },
  {
    id: "decision",
    category: "all",
    title: "Record a decision",
    description: "Context, options considered, and tripwires.",
    prompt: "Help me record a decision with context, options considered, and tripwires.",
    coworkerId: "buddy",
  },
];