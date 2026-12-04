import type { WorkspaceInput } from "@/lib/analytics-dashboard";
import {
  SAMPLE_PORTFOLIO,
  type SampleBlocker,
  type SampleProject,
  type SampleRisk,
} from "@/lib/analytics/sample-data";

export type KpiDrillDownId =
  | "active"
  | "on-track"
  | "at-risk"
  | "open-risks-blockers";

export type PortfolioDrillDown = {
  usesSampleData: boolean;
  projects: SampleProject[];
  risks: SampleRisk[];
  blockers: SampleBlocker[];
  kpis: {
    activeProjects: number;
    onTrack: number;
    atRisk: number;
    openRisksBlockers: number;
  };
};

function syntheticOwner() {
  return {
    name: "You",
    email: "you@example.com",
    slackHandle: "@you",
  };
}

function workspaceToDrillDown(workspace: WorkspaceInput): PortfolioDrillDown {
  const projects: SampleProject[] = workspace.projects.map((p) => {
    const raids = workspace.raidByProject[p.id] ?? [];
    const risks = raids.filter((r) => r.kind.toLowerCase() === "risk").length;
    const blockers = raids.filter(
      (r) =>
        r.kind.toLowerCase() === "issue" ||
        r.status.toLowerCase().includes("block"),
    ).length;
    let status: SampleProject["status"] = "on-track";
    if (risks >= 3 || blockers > 0) status = "at-risk";
    if (blockers > 1) status = "off-track";
    const completion = Math.min(92, Math.max(18, 40 + raids.length * 5));
    return {
      id: p.id,
      name: p.name,
      owner: syntheticOwner(),
      status,
      completionPct: completion,
      currentMilestone: "Current milestone",
      milestoneDueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      scheduleVarianceDays: blockers > 0 ? 7 : 0,
      budgetBurnPct: completion - 5,
      openRisks: risks,
      openBlockers: blockers,
      lastUpdate: new Date().toISOString().slice(0, 10),
      healthNote: p.goal ?? "In progress",
      nextMilestone: "Next milestone",
      daysToMilestone: 14,
      atRiskReason:
        status !== "on-track"
          ? raids[0]?.title ?? "Open RAID items need attention"
          : undefined,
      atRiskImpact: status !== "on-track" ? "Schedule risk to committed date." : undefined,
      daysAtRisk: status !== "on-track" ? 7 : undefined,
    };
  });

  const risks: SampleRisk[] = [];
  const blockers: SampleBlocker[] = [];
  for (const p of workspace.projects) {
    const raids = workspace.raidByProject[p.id] ?? [];
    for (const r of raids) {
      const isBlocker =
        r.kind.toLowerCase() === "issue" ||
        r.status.toLowerCase().includes("block");
      const base = {
        id: r.id,
        statement: r.title,
        projectId: p.id,
        projectName: p.name,
        severity: (isBlocker ? "High" : "Med") as "High" | "Med" | "Low",
        owner: syntheticOwner(),
        ageDays: 5,
        neededByDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        recommendedActionKey: isBlocker ? "draft_escalation_email" : "draft_slack_nudge",
      };
      if (isBlocker) blockers.push({ ...base });
      else risks.push({ ...base });
    }
  }

  const onTrack = projects.filter((p) => p.status === "on-track").length;
  const atRisk = projects.filter((p) => p.status !== "on-track").length;

  return {
    usesSampleData: false,
    projects,
    risks,
    blockers,
    kpis: {
      activeProjects: projects.length,
      onTrack,
      atRisk,
      openRisksBlockers: risks.length + blockers.length,
    },
  };
}

export function buildPortfolioDrillDown(
  workspace: WorkspaceInput | null | undefined,
): PortfolioDrillDown {
  const hasProjects = (workspace?.projects.length ?? 0) > 0;
  if (!hasProjects) {
    const { projects, risks, blockers } = SAMPLE_PORTFOLIO;
    const onTrack = projects.filter((p) => p.status === "on-track").length;
    const atRisk = projects.filter(
      (p) => p.status === "at-risk" || p.status === "off-track",
    ).length;
    return {
      usesSampleData: true,
      projects,
      risks,
      blockers,
      kpis: {
        activeProjects: projects.length,
        onTrack,
        atRisk,
        openRisksBlockers: risks.length + blockers.length,
      },
    };
  }
  return workspaceToDrillDown(workspace!);
}

export function filterProjects(
  data: PortfolioDrillDown,
  view: KpiDrillDownId,
): SampleProject[] {
  switch (view) {
    case "active":
      return data.projects;
    case "on-track":
      return data.projects.filter((p) => p.status === "on-track");
    case "at-risk":
      return data.projects.filter(
        (p) => p.status === "at-risk" || p.status === "off-track",
      );
    default:
      return data.projects;
  }
}

export function kpiMatchesDrillDown(data: PortfolioDrillDown): boolean {
  return (
    data.kpis.activeProjects === data.projects.length &&
    data.kpis.onTrack ===
      data.projects.filter((p) => p.status === "on-track").length &&
    data.kpis.atRisk ===
      data.projects.filter(
        (p) => p.status === "at-risk" || p.status === "off-track",
      ).length &&
    data.kpis.openRisksBlockers === data.risks.length + data.blockers.length
  );
}