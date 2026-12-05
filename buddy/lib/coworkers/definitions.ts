export type CoworkerId = "buddy" | "hermes" | "athena" | "hercules";

export type CoworkerDefinition = {
  readonly id: CoworkerId;
  readonly name: string;
  readonly title: string;
  readonly role: string;
  readonly accent: "sky" | "lavender" | "green" | "orange";
  readonly starters: readonly {
    readonly label: string;
    readonly prompt: string;
  }[];
};

export const COWORKERS: readonly CoworkerDefinition[] = [
  {
    id: "buddy",
    name: "Buddy",
    title: "Program Management Partner",
    role: "Challenge before creating; orchestrate sub-agents when needed.",
    accent: "sky",
    starters: [
      {
        label: "Add my first project",
        prompt:
          "Help me add my first project to the portfolio: ask for name, goal, and a sensible hybrid approach.",
      },
      {
        label: "Log a risk or decision",
        prompt:
          "I want to log a RAID item or decision — ask which project and walk me through it with pushback first.",
      },
    ],
  },
  {
    id: "hermes",
    name: "Hermes",
    title: "Status & follow-ups",
    role: "Morning check-ins, chasing updates, stakeholder nudges.",
    accent: "green",
    starters: [
      {
        label: "Morning portfolio check-in",
        prompt:
          "Run a morning portfolio check-in: two or three strategic questions only — no status dump.",
      },
      {
        label: "Draft stakeholder nudge",
        prompt:
          "Draft a short stakeholder nudge for an overdue dependency — no send, draft only.",
      },
    ],
  },
  {
    id: "athena",
    name: "Athena",
    title: "Strategy & clarity",
    role: "Trade-off briefs, risk/decision synthesis, meeting prep.",
    accent: "lavender",
    starters: [
      {
        label: "Trade-off brief",
        prompt:
          "Build a trade-off brief for a decision I'm facing — options, what each trades away, and tripwires.",
      },
      {
        label: "Meeting prep",
        prompt:
          "Prep me for an upcoming steering meeting using my portfolio memory — key risks and open decisions.",
      },
    ],
  },
  {
    id: "hercules",
    name: "Hercules",
    title: "Execution & hygiene",
    role: "RAID updates, action tracking, transcript extraction.",
    accent: "orange",
    starters: [
      {
        label: "Update RAID log",
        prompt:
          "Help me update the RAID log for my main project — open items, owners, and due dates.",
      },
      {
        label: "Extract actions from transcript",
        prompt:
          "I will paste or reference a meeting transcript — extract action items and RAID candidates.",
      },
    ],
  },
] as const;

export const ONBOARDING_STARTERS: readonly {
  readonly label: string;
  readonly prompt: string;
  readonly coworkerId?: CoworkerId;
}[] = [
  {
    label: "Add my first project",
    prompt: COWORKERS[0].starters[0].prompt,
    coworkerId: "buddy",
  },
  {
    label: "Log a risk or decision",
    prompt: COWORKERS[0].starters[1].prompt,
    coworkerId: "buddy",
  },
  {
    label: "Ask Athena for a trade-off brief",
    prompt: COWORKERS[2].starters[0].prompt,
    coworkerId: "athena",
  },
  {
    label: "Upload a meeting transcript",
    prompt:
      "I'll upload a transcript next — tell me what RAID and action items to look for once it's in memory.",
    coworkerId: "hercules",
  },
  {
    label: "Run Hermes morning check-in",
    prompt: COWORKERS[1].starters[0].prompt,
    coworkerId: "hermes",
  },
];

export function parseCoworkerId(value: unknown): CoworkerId {
  if (
    value === "buddy" ||
    value === "hermes" ||
    value === "athena" ||
    value === "hercules"
  ) {
    return value;
  }
  return "buddy";
}

export function coworkerById(id: CoworkerId): CoworkerDefinition {
  const found = COWORKERS.find((c) => c.id === id);
  return found ?? COWORKERS[0];
}
