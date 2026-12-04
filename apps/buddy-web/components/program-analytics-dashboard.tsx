"use client";

import { DraftDrawer, improveDraftViaChat } from "@/components/draft-drawer";
import { getItemActionState } from "@/lib/actions/action-state";
import {
  actionLabel,
  atRiskEmailDraft,
  atRiskSlackDraft,
  availableActionsForItem,
  buildDraftForAction,
  pickRecommendedAction,
  raidItemFromBlocker,
  raidItemFromRisk,
  type ActionKey,
  type MessageDraft,
  type RaidLineItem,
} from "@/lib/actions/drafts";
import type { WorkspaceInput } from "@/lib/analytics-dashboard";
import {
  buildPortfolioDrillDown,
  filterProjects,
  type KpiDrillDownId,
} from "@/lib/analytics/kpi-drilldown";
import type { SampleProject } from "@/lib/analytics/sample-data";
import { SAMPLE_STAKEHOLDER } from "@/lib/analytics/sample-data";
import { type ReactNode, useMemo, useState } from "react";

type Props = {
  workspace: WorkspaceInput | null;
  onAskAthena: (prompt: string) => void;
  onSendToHercules: (prompt: string) => void;
};

type SortKey =
  | "name"
  | "owner"
  | "status"
  | "completionPct"
  | "milestoneDueDate"
  | "scheduleVarianceDays"
  | "openRisks";

export function ProgramAnalyticsDashboard({
  workspace,
  onAskAthena,
  onSendToHercules,
}: Props) {
  const data = useMemo(() => buildPortfolioDrillDown(workspace), [workspace]);
  const [drillDown, setDrillDown] = useState<KpiDrillDownId | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [draftOpen, setDraftOpen] = useState(false);
  const [draft, setDraft] = useState<MessageDraft | null>(null);
  const [draftItemId, setDraftItemId] = useState<string | undefined>();

  const { kpis, usesSampleData } = data;

  function openDraft(d: MessageDraft, itemId?: string) {
    setDraft(d);
    setDraftItemId(itemId);
    setDraftOpen(true);
  }

  function runAction(
    action: ActionKey,
  ctx: {
    projectName: string;
    owner: SampleProject["owner"];
    statement: string;
    neededByDate: string;
    atRiskImpact?: string;
    itemId?: string;
  },
  ) {
    if (action === "send_to_hercules") {
      onSendToHercules(
        `Triage this RAID item for ${ctx.projectName}: ${ctx.statement}. Suggest owners and next steps.`,
      );
      return;
    }
    const built = buildDraftForAction(action, {
      projectName: ctx.projectName,
      owner: ctx.owner,
      statement: ctx.statement,
      neededByDate: ctx.neededByDate,
      stakeholder: SAMPLE_STAKEHOLDER,
      atRiskImpact: ctx.atRiskImpact,
    });
    openDraft(built, ctx.itemId);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const activeProjects = useMemo(() => {
    const rows = filterProjects(data, drillDown ?? "active");
    return [...rows].sort((a, b) => compareProject(a, b, sortKey, sortDir));
  }, [data, drillDown, sortKey, sortDir]);

  return (
    <section className="flex min-h-0 w-full flex-1 flex-col" aria-label="Program analytics">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-[#111827]">Program analytics</h2>
        {usesSampleData ? (
          <span className="rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-0.5 text-[11px] font-medium text-[#6B7280]">
            Sample data
          </span>
        ) : null}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiButton
          label="Active projects"
          value={kpis.activeProjects}
          active={drillDown === "active"}
          onClick={() => setDrillDown((v) => (v === "active" ? null : "active"))}
        />
        <KpiButton
          label="On track"
          value={kpis.onTrack}
          dot="emerald"
          active={drillDown === "on-track"}
          onClick={() => setDrillDown((v) => (v === "on-track" ? null : "on-track"))}
        />
        <KpiButton
          label="At risk"
          value={kpis.atRisk}
          dot="amber"
          active={drillDown === "at-risk"}
          onClick={() => setDrillDown((v) => (v === "at-risk" ? null : "at-risk"))}
        />
        <KpiButton
          label="Open risks & blockers"
          value={kpis.openRisksBlockers}
          dot="rose"
          active={drillDown === "open-risks-blockers"}
          onClick={() =>
            setDrillDown((v) =>
              v === "open-risks-blockers" ? null : "open-risks-blockers",
            )
          }
        />
      </div>

      {drillDown === "open-risks-blockers" ? (
        <RisksBlockersView
          risks={data.risks}
          blockers={data.blockers}
          onPickRisk={(risk) => {
            const raid = raidItemFromRisk(risk);
            const primary = pickRecommendedAction(raid);
            return {
              primary,
              all: availableActionsForItem(raid, primary),
              raid,
            };
          }}
          onPickBlocker={(blocker) => {
            const raid = raidItemFromBlocker(blocker);
            const primary = pickRecommendedAction(raid);
            return {
              primary,
              all: availableActionsForItem(raid, primary),
              raid,
            };
          }}
          runAction={runAction}
        />
      ) : drillDown === "at-risk" ? (
        <AtRiskView
          projects={filterProjects(data, "at-risk")}
          onDraftEmail={(p) => openDraft(atRiskEmailDraft(p), p.id)}
          onDraftSlack={(p) => openDraft(atRiskSlackDraft(p), p.id)}
          onAskAthena={(p) =>
            onAskAthena(
              `Athena, help me weigh trade-offs for ${p.name}: ${p.atRiskReason ?? "at risk"}. Impact: ${p.atRiskImpact ?? "TBD"}. What options should I present to stakeholders?`,
            )
          }
        />
      ) : drillDown === "on-track" ? (
        <OnTrackView projects={filterProjects(data, "on-track")} />
      ) : drillDown === "active" ? (
        <ActiveProjectsTable
          projects={activeProjects}
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={toggleSort}
        />
      ) : (
        <SummaryTable projects={data.projects} />
      )}

      {drillDown ? (
        <button
          type="button"
          className="mt-4 w-fit text-[13px] font-medium text-[#6B7280] hover:text-[#111827]"
          onClick={() => setDrillDown(null)}
        >
          ← Close drill-down
        </button>
      ) : null}

      <DraftDrawer
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        draft={draft}
        itemId={draftItemId}
        onImproveWithBuddy={(body) => improveDraftViaChat(body).catch(() => null)}
      />
    </section>
  );
}

function compareProject(
  a: SampleProject,
  b: SampleProject,
  key: SortKey,
  dir: "asc" | "desc",
): number {
  const mul = dir === "asc" ? 1 : -1;
  switch (key) {
    case "name":
      return mul * a.name.localeCompare(b.name);
    case "owner":
      return mul * a.owner.name.localeCompare(b.owner.name);
    case "status":
      return mul * a.status.localeCompare(b.status);
    case "completionPct":
      return mul * (a.completionPct - b.completionPct);
    case "milestoneDueDate":
      return mul * a.milestoneDueDate.localeCompare(b.milestoneDueDate);
    case "scheduleVarianceDays":
      return mul * (a.scheduleVarianceDays - b.scheduleVarianceDays);
    case "openRisks":
      return mul * (a.openRisks + a.openBlockers - (b.openRisks + b.openBlockers));
    default:
      return 0;
  }
}

function KpiButton({
  label,
  value,
  dot,
  active,
  onClick,
}: {
  label: string;
  value: number;
  dot?: "emerald" | "amber" | "rose";
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`kpi-card px-3 py-3 text-left transition-colors ${
        active ? "kpi-card--active bg-[var(--color-primary-soft)]" : "hover:bg-[var(--color-blue-soft)]"
      }`}
    >
      <p className="text-[11px] font-medium text-[#6B7280]">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-[20px] font-semibold text-[#111827]">
        {dot ? <StatusDot tone={dot} /> : null}
        {value}
      </p>
    </button>
  );
}

function SortTh({
  label,
  col,
  sortKey,
  sortDir,
  onSort,
}: {
  label: string;
  col: SortKey;
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (k: SortKey) => void;
}) {
  const active = sortKey === col;
  return (
    <th className="px-3 py-2.5">
      <button
        type="button"
        className="font-semibold uppercase tracking-wide hover:text-[#111827]"
        onClick={() => onSort(col)}
      >
        {label}
        {active ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
}

function ActiveProjectsTable({
  projects,
  sortKey,
  sortDir,
  onSort,
}: {
  projects: SampleProject[];
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (k: SortKey) => void;
}) {
  return (
    <DrillPanel title="All active projects">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-[13px]">
          <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] text-[#6B7280]">
            <tr>
              <SortTh label="Project" col="name" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortTh label="Owner" col="owner" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortTh label="Status" col="status" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortTh label="Complete" col="completionPct" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th className="px-3 py-2.5 font-semibold uppercase">Milestone</th>
              <SortTh label="Variance" col="scheduleVarianceDays" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th className="px-3 py-2.5 font-semibold uppercase">Budget</th>
              <SortTh label="Risks" col="openRisks" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th className="px-3 py-2.5 font-semibold uppercase">Last update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {projects.map((row) => (
              <tr key={row.id} className="hover:bg-[#FAFAFA]">
                <td className="px-3 py-3 font-medium text-[#111827]">{row.name}</td>
                <td className="px-3 py-3 text-[#6B7280]">{row.owner.name}</td>
                <td className="px-3 py-3">
                  <TrackPill status={row.status} />
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <span>{row.completionPct}%</span>
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#E5E7EB]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-blue)]"
                        style={{ width: `${row.completionPct}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-[#6B7280]">
                  {row.currentMilestone}
                  <span className="block text-[11px]">Due {row.milestoneDueDate}</span>
                </td>
                <td className="px-3 py-3 text-[#111827]">
                  {row.scheduleVarianceDays > 0
                    ? `+${row.scheduleVarianceDays}d`
                    : `${row.scheduleVarianceDays}d`}
                </td>
                <td className="px-3 py-3">{row.budgetBurnPct}%</td>
                <td className="px-3 py-3">
                  {row.openRisks} / {row.openBlockers}
                </td>
                <td className="px-3 py-3 text-[#6B7280]">{row.lastUpdate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DrillPanel>
  );
}

function OnTrackView({ projects }: { projects: SampleProject[] }) {
  return (
    <DrillPanel title="On-track projects">
      <table className="w-full text-left text-[13px]">
        <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase text-[#6B7280]">
          <tr>
            <th className="px-4 py-2.5">Project</th>
            <th className="px-3 py-2.5">Owner</th>
            <th className="px-3 py-2.5">Complete</th>
            <th className="px-3 py-2.5">Next milestone</th>
            <th className="px-3 py-2.5">Days to milestone</th>
            <th className="px-3 py-2.5">Health note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F3F4F6]">
          {projects.map((row) => (
            <tr key={row.id} className="hover:bg-[#FAFAFA]">
              <td className="px-4 py-3 font-medium">{row.name}</td>
              <td className="px-3 py-3 text-[#6B7280]">{row.owner.name}</td>
              <td className="px-3 py-3">{row.completionPct}%</td>
              <td className="px-3 py-3">{row.nextMilestone}</td>
              <td className="px-3 py-3">{row.daysToMilestone}</td>
              <td className="px-3 py-3 text-[#6B7280]">{row.healthNote}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DrillPanel>
  );
}

function AtRiskView({
  projects,
  onDraftEmail,
  onDraftSlack,
  onAskAthena,
}: {
  projects: SampleProject[];
  onDraftEmail: (p: SampleProject) => void;
  onDraftSlack: (p: SampleProject) => void;
  onAskAthena: (p: SampleProject) => void;
}) {
  return (
    <DrillPanel title="At-risk projects">
      <ul className="divide-y divide-[#F3F4F6]">
        {projects.map((p) => (
          <li key={p.id} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[#111827]">{p.name}</p>
              <p className="mt-1 text-[13px] text-[#6B7280]">
                {p.atRiskReason ?? "Schedule or scope pressure"}
              </p>
              <p className="mt-1 text-[12px] text-[#111827]">
                Impact: {p.atRiskImpact ?? "Delivery date at risk"}
              </p>
              <p className="mt-2 text-[12px] text-[#6B7280]">
                Owner {p.owner.name} · {p.daysAtRisk ?? 0} days at risk
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-[12px] hover:bg-[#F9FAFB]"
                onClick={() => onDraftEmail(p)}
              >
                Draft email
              </button>
              <button
                type="button"
                className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-[12px] hover:bg-[#F9FAFB]"
                onClick={() => onDraftSlack(p)}
              >
                Draft Slack message
              </button>
              <button
                type="button"
                className="rounded-lg bg-[#18181B] px-3 py-1.5 text-[12px] font-medium text-white"
                onClick={() => onAskAthena(p)}
              >
                Ask Athena
              </button>
            </div>
          </li>
        ))}
      </ul>
    </DrillPanel>
  );
}

function RisksBlockersView({
  risks,
  blockers,
  onPickRisk,
  onPickBlocker,
  runAction,
}: {
  risks: import("@/lib/analytics/sample-data").SampleRisk[];
  blockers: import("@/lib/analytics/sample-data").SampleBlocker[];
  onPickRisk: (
    item: import("@/lib/analytics/sample-data").SampleRisk,
  ) => { primary: ActionKey; all: ActionKey[]; raid: RaidLineItem };
  onPickBlocker: (
    item: import("@/lib/analytics/sample-data").SampleBlocker,
  ) => { primary: ActionKey; all: ActionKey[]; raid: RaidLineItem };
  runAction: (
    action: ActionKey,
    ctx: {
      projectName: string;
      owner: SampleProject["owner"];
      statement: string;
      neededByDate: string;
      itemId?: string;
    },
  ) => void;
}) {
  return (
    <DrillPanel title="Open risks & blockers">
      <h3 className="border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2 text-[12px] font-semibold uppercase text-[#6B7280]">
        Risks ({risks.length})
      </h3>
      <RaidList
        items={risks}
        pick={(item) => onPickRisk(item)}
        runAction={runAction}
      />
      <h3 className="mt-4 border-b border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2 text-[12px] font-semibold uppercase text-[#6B7280]">
        Blockers ({blockers.length})
      </h3>
      <RaidList
        items={blockers}
        pick={(item) => onPickBlocker(item)}
        runAction={runAction}
      />
    </DrillPanel>
  );
}

function RaidList<
  T extends {
    id: string;
    statement: string;
    projectName: string;
    severity: string;
    owner: SampleProject["owner"];
    ageDays: number;
    neededByDate: string;
  },
>({
  items,
  pick,
  runAction,
}: {
  items: T[];
  pick: (item: T) => { primary: ActionKey; all: ActionKey[] };
  runAction: (
    action: ActionKey,
    ctx: {
      projectName: string;
      owner: SampleProject["owner"];
      statement: string;
      neededByDate: string;
      itemId?: string;
    },
  ) => void;
}) {
  return (
    <ul className="divide-y divide-[#F3F4F6]">
      {items.map((item) => {
        const { primary, all } = pick(item);
        const state = getItemActionState(item.id);
        const secondary = all.filter((a) => a !== primary);
        return (
          <li key={item.id} className="px-4 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-[#111827]">{item.statement}</p>
                <p className="mt-2 text-[12px] text-[#6B7280]">
                  {item.projectName} · {item.severity} · {item.owner.name} · {item.ageDays}d · by{" "}
                  {item.neededByDate}
                </p>
                {state ? (
                  <span
                    className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      state === "done"
                        ? "bg-[#F0FDF4] text-[#166534]"
                        : "bg-[#F3F4F6] text-[#3F3F46]"
                    }`}
                  >
                    {state === "done" ? "Done" : "Drafted"}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-lg bg-[#18181B] px-3 py-1.5 text-[12px] font-medium text-white"
                  onClick={() =>
                    runAction(primary, {
                      projectName: item.projectName,
                      owner: item.owner,
                      statement: item.statement,
                      neededByDate: item.neededByDate,
                      itemId: item.id,
                    })
                  }
                >
                  {actionLabel(primary)}
                </button>
                {secondary.map((action) => (
                  <button
                    key={action}
                    type="button"
                    className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-[12px] hover:bg-[#F9FAFB]"
                    onClick={() =>
                      runAction(action, {
                        projectName: item.projectName,
                        owner: item.owner,
                        statement: item.statement,
                        neededByDate: item.neededByDate,
                        itemId: item.id,
                      })
                    }
                  >
                    {actionLabel(action)}
                  </button>
                ))}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SummaryTable({ projects }: { projects: SampleProject[] }) {
  return (
    <DrillPanel title="Portfolio snapshot">
      <table className="w-full text-left text-[13px]">
        <thead className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11px] font-semibold uppercase text-[#6B7280]">
          <tr>
            <th className="px-4 py-2.5">Project</th>
            <th className="hidden px-3 py-2.5 sm:table-cell">Status</th>
            <th className="hidden px-3 py-2.5 md:table-cell">Owner</th>
            <th className="px-3 py-2.5">Complete</th>
            <th className="px-3 py-2.5 text-right">Open risks</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F3F4F6]">
          {projects.map((row) => (
            <tr key={row.id} className="hover:bg-[#FAFAFA]">
              <td className="px-4 py-3 font-medium text-[#111827]">{row.name}</td>
              <td className="hidden px-3 py-3 sm:table-cell">
                <TrackPill status={row.status} />
              </td>
              <td className="hidden px-3 py-3 text-[#6B7280] md:table-cell">{row.owner.name}</td>
              <td className="px-3 py-3">{row.completionPct}%</td>
              <td className="px-3 py-3 text-right">{row.openRisks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DrillPanel>
  );
}

function DrillPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
      <h3 className="border-b border-[#E5E7EB] px-4 py-3 text-[14px] font-semibold text-[#111827]">
        {title}
      </h3>
      {children}
    </div>
  );
}

function TrackPill({ status }: { status: SampleProject["status"] }) {
  const map = {
    "on-track": {
      label: "On track",
      className: "bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]",
      dot: "emerald" as const,
    },
    "at-risk": {
      label: "At risk",
      className: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
      dot: "amber" as const,
    },
    "off-track": {
      label: "Off track",
      className: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
      dot: "rose" as const,
    },
  };
  const s = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${s.className}`}
    >
      <StatusDot tone={s.dot} />
      {s.label}
    </span>
  );
}

function StatusDot({ tone }: { tone: "emerald" | "amber" | "rose" | "zinc" }) {
  const colors = {
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    zinc: "bg-zinc-400",
  };
  return (
    <span
      className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${colors[tone]}`}
      aria-hidden
    />
  );
}