export type PersonRef = {
  name: string;
  email: string;
  slackHandle: string;
};

export type ProjectTrackStatus = "on-track" | "at-risk" | "off-track";

export type SampleProject = {
  id: string;
  name: string;
  owner: PersonRef;
  status: ProjectTrackStatus;
  completionPct: number;
  currentMilestone: string;
  milestoneDueDate: string;
  scheduleVarianceDays: number;
  budgetBurnPct: number;
  openRisks: number;
  openBlockers: number;
  lastUpdate: string;
  healthNote: string;
  nextMilestone: string;
  daysToMilestone: number;
  atRiskReason?: string;
  atRiskImpact?: string;
  daysAtRisk?: number;
};

export type Severity = "High" | "Med" | "Low";

export type SampleRisk = {
  id: string;
  statement: string;
  projectId: string;
  projectName: string;
  severity: Severity;
  owner: PersonRef;
  ageDays: number;
  neededByDate: string;
  recommendedActionKey: string;
};

export type SampleBlocker = {
  id: string;
  statement: string;
  projectId: string;
  projectName: string;
  severity: Severity;
  owner: PersonRef;
  ageDays: number;
  neededByDate: string;
  recommendedActionKey: string;
};

export type SamplePortfolioBundle = {
  projects: SampleProject[];
  risks: SampleRisk[];
  blockers: SampleBlocker[];
};

const STAKEHOLDER: PersonRef = {
  name: "N. Okonkwo",
  email: "n.okonkwo@example.com",
  slackHandle: "@nina.ok",
};

export const SAMPLE_PORTFOLIO: SamplePortfolioBundle = {
  projects: [
    {
      id: "sample_0",
      name: "Checkout Revamp",
      owner: {
        name: "J. Rivera",
        email: "j.rivera@example.com",
        slackHandle: "@j.rivera",
      },
      status: "on-track",
      completionPct: 72,
      currentMilestone: "Payment UX beta",
      milestoneDueDate: "2026-12-18",
      scheduleVarianceDays: -2,
      budgetBurnPct: 68,
      openRisks: 2,
      openBlockers: 0,
      lastUpdate: "2026-12-03",
      healthNote: "Ahead on QA; vendor signed off on sandbox.",
      nextMilestone: "Launch readiness review",
      daysToMilestone: 14,
    },
    {
      id: "sample_1",
      name: "Mobile Auth v2",
      owner: {
        name: "S. Patel",
        email: "s.patel@example.com",
        slackHandle: "@s.patel",
      },
      status: "at-risk",
      completionPct: 48,
      currentMilestone: "Biometric rollout",
      milestoneDueDate: "2026-12-12",
      scheduleVarianceDays: 9,
      budgetBurnPct: 54,
      openRisks: 4,
      openBlockers: 1,
      lastUpdate: "2026-12-02",
      healthNote: "Device lab backlog; need decision on scope cut.",
      nextMilestone: "Security pen test",
      daysToMilestone: 8,
      atRiskReason: "Security review not scheduled; launch window slipping.",
      atRiskImpact: "Miss Q4 mobile retention target by ~3 pts.",
      daysAtRisk: 12,
    },
    {
      id: "sample_2",
      name: "Data Pipeline Migration",
      owner: {
        name: "M. Chen",
        email: "m.chen@example.com",
        slackHandle: "@m.chen",
      },
      status: "on-track",
      completionPct: 61,
      currentMilestone: "Cutover rehearsal #2",
      milestoneDueDate: "2026-12-22",
      scheduleVarianceDays: 0,
      budgetBurnPct: 49,
      openRisks: 1,
      openBlockers: 0,
      lastUpdate: "2026-12-04",
      healthNote: "Platform dependency on track after sync.",
      nextMilestone: "Production cutover",
      daysToMilestone: 21,
    },
    {
      id: "sample_3",
      name: "Enterprise SSO",
      owner: {
        name: "A. Brooks",
        email: "a.brooks@example.com",
        slackHandle: "@a.brooks",
      },
      status: "off-track",
      completionPct: 35,
      currentMilestone: "IdP federation",
      milestoneDueDate: "2026-12-09",
      scheduleVarianceDays: 18,
      budgetBurnPct: 41,
      openRisks: 5,
      openBlockers: 2,
      lastUpdate: "2026-11-28",
      healthNote: "Blocked on Legal data-retention wording.",
      nextMilestone: "Customer pilot",
      daysToMilestone: -3,
      atRiskReason: "Legal has not approved data-retention language.",
      atRiskImpact: "Two enterprise deals in late stage may stall.",
      daysAtRisk: 21,
    },
  ],
  risks: [
    {
      id: "risk_1",
      statement:
        "Vendor API rate limits may throttle checkout peak traffic during launch week.",
      projectId: "sample_0",
      projectName: "Checkout Revamp",
      severity: "High",
      owner: {
        name: "J. Rivera",
        email: "j.rivera@example.com",
        slackHandle: "@j.rivera",
      },
      ageDays: 9,
      neededByDate: "2026-12-15",
      recommendedActionKey: "draft_escalation_email",
    },
    {
      id: "risk_2",
      statement:
        "Security review for Mobile Auth v2 is not yet scheduled with Infosec.",
      projectId: "sample_1",
      projectName: "Mobile Auth v2",
      severity: "High",
      owner: {
        name: "S. Patel",
        email: "s.patel@example.com",
        slackHandle: "@s.patel",
      },
      ageDays: 14,
      neededByDate: "2026-12-10",
      recommendedActionKey: "schedule_sync",
    },
    {
      id: "risk_3",
      statement:
        "Platform team migration window may slip, delaying pipeline cutover rehearsal.",
      projectId: "sample_2",
      projectName: "Data Pipeline Migration",
      severity: "Med",
      owner: {
        name: "M. Chen",
        email: "m.chen@example.com",
        slackHandle: "@m.chen",
      },
      ageDays: 5,
      neededByDate: "2026-12-20",
      recommendedActionKey: "draft_slack_nudge",
    },
    {
      id: "risk_4",
      statement:
        "Unclear data-retention requirement from Legal blocks SSO contract language.",
      projectId: "sample_3",
      projectName: "Enterprise SSO",
      severity: "High",
      owner: {
        name: "A. Brooks",
        email: "a.brooks@example.com",
        slackHandle: "@a.brooks",
      },
      ageDays: 21,
      neededByDate: "2026-12-08",
      recommendedActionKey: "request_decision",
    },
    {
      id: "risk_5",
      statement:
        "Key engineer on leave during Enterprise SSO cutover weekend.",
      projectId: "sample_3",
      projectName: "Enterprise SSO",
      severity: "Med",
      owner: {
        name: "A. Brooks",
        email: "a.brooks@example.com",
        slackHandle: "@a.brooks",
      },
      ageDays: 3,
      neededByDate: "2026-12-14",
      recommendedActionKey: "schedule_sync",
    },
    {
      id: "risk_6",
      statement:
        "Fraud model latency regression could delay Checkout Revamp A/B readout.",
      projectId: "sample_0",
      projectName: "Checkout Revamp",
      severity: "Low",
      owner: {
        name: "J. Rivera",
        email: "j.rivera@example.com",
        slackHandle: "@j.rivera",
      },
      ageDays: 2,
      neededByDate: "2026-12-19",
      recommendedActionKey: "draft_slack_nudge",
    },
  ],
  blockers: [
    {
      id: "blocker_1",
      statement:
        "Infosec pen test slot unavailable until January — blocks Mobile Auth release.",
      projectId: "sample_1",
      projectName: "Mobile Auth v2",
      severity: "High",
      owner: {
        name: "S. Patel",
        email: "s.patel@example.com",
        slackHandle: "@s.patel",
      },
      ageDays: 18,
      neededByDate: "2026-12-11",
      recommendedActionKey: "draft_escalation_email",
    },
    {
      id: "blocker_2",
      statement:
        "Legal has not returned redlines on enterprise DPA for SSO.",
      projectId: "sample_3",
      projectName: "Enterprise SSO",
      severity: "High",
      owner: {
        name: "A. Brooks",
        email: "a.brooks@example.com",
        slackHandle: "@a.brooks",
      },
      ageDays: 16,
      neededByDate: "2026-12-07",
      recommendedActionKey: "request_decision",
    },
    {
      id: "blocker_3",
      statement:
        "Dependency on Platform team schema migration — change window slipped one sprint.",
      projectId: "sample_2",
      projectName: "Data Pipeline Migration",
      severity: "Med",
      owner: {
        name: "M. Chen",
        email: "m.chen@example.com",
        slackHandle: "@m.chen",
      },
      ageDays: 11,
      neededByDate: "2026-12-18",
      recommendedActionKey: "draft_slack_nudge",
    },
    {
      id: "blocker_4",
      statement:
        "Staging environment certificate expired; blocks end-to-end SSO tests.",
      projectId: "sample_3",
      projectName: "Enterprise SSO",
      severity: "Med",
      owner: {
        name: "A. Brooks",
        email: "a.brooks@example.com",
        slackHandle: "@a.brooks",
      },
      ageDays: 4,
      neededByDate: "2026-12-06",
      recommendedActionKey: "send_to_hercules",
    },
    {
      id: "blocker_5",
      statement:
        "Apple Pay entitlement approval pending — blocks checkout wallet rollout.",
      projectId: "sample_0",
      projectName: "Checkout Revamp",
      severity: "Low",
      owner: {
        name: "J. Rivera",
        email: "j.rivera@example.com",
        slackHandle: "@j.rivera",
      },
      ageDays: 6,
      neededByDate: "2026-12-21",
      recommendedActionKey: "draft_slack_nudge",
    },
  ],
};

export const SAMPLE_STAKEHOLDER = STAKEHOLDER;

/** Weekly KPI snapshots for the sample portfolio; the last entry matches today's sample KPIs. */
export const SAMPLE_KPI_HISTORY: readonly {
  date: string;
  activeProjects: number;
  onTrack: number;
  atRisk: number;
  openRisksBlockers: number;
}[] = [
  { date: "2026-10-19", activeProjects: 3, onTrack: 2, atRisk: 1, openRisksBlockers: 5 },
  { date: "2026-10-26", activeProjects: 3, onTrack: 2, atRisk: 1, openRisksBlockers: 6 },
  { date: "2026-11-02", activeProjects: 4, onTrack: 3, atRisk: 1, openRisksBlockers: 6 },
  { date: "2026-11-09", activeProjects: 4, onTrack: 3, atRisk: 1, openRisksBlockers: 8 },
  { date: "2026-11-16", activeProjects: 4, onTrack: 3, atRisk: 1, openRisksBlockers: 9 },
  { date: "2026-11-23", activeProjects: 4, onTrack: 2, atRisk: 2, openRisksBlockers: 10 },
  { date: "2026-11-30", activeProjects: 4, onTrack: 2, atRisk: 2, openRisksBlockers: 12 },
  { date: "2026-12-07", activeProjects: 4, onTrack: 2, atRisk: 2, openRisksBlockers: 11 },
];