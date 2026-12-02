export type WorkspaceProject = {
  id: string;
  name: string;
  goal: string | null;
};

export type WorkspaceRaidItem = {
  id: string;
  kind: string;
  title: string;
  status: string;
};

export type WorkspaceInput = {
  projects: WorkspaceProject[];
  raidByProject: Record<string, WorkspaceRaidItem[]>;
  decisionsByProject: Record<string, { id: string; decision: string }[]>;
};

export type ProjectHealthRow = {
  id: string;
  name: string;
  status: "on-track" | "at-risk" | "blocked";
  owner: string;
  completionPct: number;
  openRisks: number;
  isSample: boolean;
};

export type AnalyticsKpis = {
  activeProjects: number;
  onTrack: number;
  atRisk: number;
  openRaidRisks: number;
  openBlockers: number;
  openDecisions: number;
  velocityLabel: string;
};

export type ProgramAnalyticsDashboard = {
  kpis: AnalyticsKpis;
  projects: ProjectHealthRow[];
  usesSampleData: boolean;
};

const SAMPLE_ROWS: Omit<ProjectHealthRow, "id" | "isSample">[] = [
  {
    name: "Checkout Revamp",
    status: "on-track",
    owner: "J. Rivera",
    completionPct: 72,
    openRisks: 2,
  },
  {
    name: "Mobile Auth v2",
    status: "at-risk",
    owner: "S. Patel",
    completionPct: 48,
    openRisks: 4,
  },
  {
    name: "Data Pipeline Migration",
    status: "on-track",
    owner: "M. Chen",
    completionPct: 61,
    openRisks: 1,
  },
  {
    name: "Enterprise SSO",
    status: "blocked",
    owner: "A. Brooks",
    completionPct: 35,
    openRisks: 5,
  },
];

function inferStatus(
  risks: number,
  blockers: number,
): ProjectHealthRow["status"] {
  if (blockers > 0) return "blocked";
  if (risks >= 3) return "at-risk";
  return "on-track";
}

function estimateCompletion(goal: string | null, raidCount: number): number {
  const base = goal && goal.length > 40 ? 55 : 45;
  return Math.min(92, Math.max(18, base + Math.min(30, raidCount * 4)));
}

export function buildProgramAnalyticsDashboard(
  workspace: WorkspaceInput | null | undefined,
): ProgramAnalyticsDashboard {
  const projects = workspace?.projects ?? [];
  const hasRealProjects = projects.length > 0;

  if (!hasRealProjects) {
    const rows: ProjectHealthRow[] = SAMPLE_ROWS.map((r, i) => ({
      ...r,
      id: `sample_${i}`,
      isSample: true,
    }));
    const onTrack = rows.filter((r) => r.status === "on-track").length;
    const atRisk = rows.filter((r) => r.status === "at-risk").length;
    const openRaidRisks = rows.reduce((n, r) => n + r.openRisks, 0);
    const openBlockers = rows.filter((r) => r.status === "blocked").length;
    return {
      usesSampleData: true,
      kpis: {
        activeProjects: rows.length,
        onTrack,
        atRisk,
        openRaidRisks,
        openBlockers,
        openDecisions: 6,
        velocityLabel: "Sprint 14 · 38 pts",
      },
      projects: rows,
    };
  }

  const raidByProject = workspace!.raidByProject;
  const decisionsByProject = workspace!.decisionsByProject;

  let openRaidRisks = 0;
  let openBlockers = 0;
  let openDecisions = 0;

  const rows: ProjectHealthRow[] = projects.map((p) => {
    const raids = raidByProject[p.id] ?? [];
    const risks = raids.filter((r) => r.kind.toLowerCase() === "risk").length;
    const blockers = raids.filter(
      (r) =>
        r.kind.toLowerCase() === "issue" ||
        r.status.toLowerCase().includes("block"),
    ).length;
    openRaidRisks += risks;
    openBlockers += blockers;
    const openRisks = risks + blockers;
    return {
      id: p.id,
      name: p.name,
      status: inferStatus(risks, blockers),
      owner: "You",
      completionPct: estimateCompletion(p.goal, raids.length),
      openRisks,
      isSample: false,
    };
  });

  for (const list of Object.values(decisionsByProject)) {
    openDecisions += list.length;
  }

  const onTrack = rows.filter((r) => r.status === "on-track").length;
  const atRisk = rows.filter((r) => r.status === "at-risk").length;

  const velocityLabel =
    projects.length >= 3
      ? `Milestone cadence · ${projects.length} active`
      : `Portfolio · ${projects.length} active`;

  return {
    usesSampleData: false,
    kpis: {
      activeProjects: rows.length,
      onTrack,
      atRisk,
      openRaidRisks,
      openBlockers,
      openDecisions,
      velocityLabel,
    },
    projects: rows,
  };
}