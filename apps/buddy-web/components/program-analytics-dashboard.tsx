"use client";

import { DraftDrawer, improveDraftViaChat } from "@/components/draft-drawer";
import {
  DeliveryProgressCard,
  PortfolioHealthCard,
  RiskSeverityCard,
  ScheduleVarianceCard,
  Sparkline,
} from "@/components/portfolio-charts";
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
import {
  appendKpiSnapshot,
  formatShortDate,
  kpiDelta,
  kpiSeries,
  loadKpiHistory,
  saveKpiHistory,
  todayIsoDate,
  type KpiKey,
  type KpiSnapshot,
} from "@/lib/analytics/kpi-history";
import type {
  SampleBlocker,
  SampleProject,
  SampleRisk,
} from "@/lib/analytics/sample-data";
import { SAMPLE_KPI_HISTORY, SAMPLE_STAKEHOLDER } from "@/lib/analytics/sample-data";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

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

type Tone = "brand" | "emerald" | "amber" | "rose";

const TONE_HEX: Record<Tone, string> = {
  brand: "#7c3aed",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
};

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
  const [liveHistory, setLiveHistory] = useState<KpiSnapshot[]>([]);
  const drillRef = useRef<HTMLDivElement>(null);

  const { kpis, usesSampleData } = data;
  const { activeProjects, onTrack, atRisk, openRisksBlockers } = kpis;

  useEffect(() => {
    if (usesSampleData) return;
    const next = appendKpiSnapshot(
      loadKpiHistory(),
      { activeProjects, onTrack, atRisk, openRisksBlockers },
      todayIsoDate(),
    );
    saveKpiHistory(next);
    setLiveHistory(next);
  }, [usesSampleData, activeProjects, onTrack, atRisk, openRisksBlockers]);

  useEffect(() => {
    if (drillDown) {
      drillRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [drillDown]);

  const history: readonly KpiSnapshot[] = usesSampleData ? SAMPLE_KPI_HISTORY : liveHistory;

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

  function toggleDrill(id: KpiDrillDownId) {
    setDrillDown((v) => (v === id ? null : id));
  }

  const activeRows = useMemo(() => {
    const rows = filterProjects(data, drillDown ?? "active");
    return [...rows].sort((a, b) => compareProject(a, b, sortKey, sortDir));
  }, [data, drillDown, sortKey, sortDir]);

  const kpiCards: {
    id: KpiDrillDownId;
    key: KpiKey;
    label: string;
    value: number;
    tone: Tone;
    upIsGood: boolean | null;
    caption: string;
  }[] = [
    {
      id: "active",
      key: "activeProjects",
      label: "Active projects",
      value: activeProjects,
      tone: "brand",
      upIsGood: null,
      caption: "In flight",
    },
    {
      id: "on-track",
      key: "onTrack",
      label: "On track",
      value: onTrack,
      tone: "emerald",
      upIsGood: true,
      caption: `${pctOf(onTrack, activeProjects)}% of portfolio`,
    },
    {
      id: "at-risk",
      key: "atRisk",
      label: "At risk",
      value: atRisk,
      tone: "amber",
      upIsGood: false,
      caption: `${pctOf(atRisk, activeProjects)}% of portfolio`,
    },
    {
      id: "open-risks-blockers",
      key: "openRisksBlockers",
      label: "Open risks & blockers",
      value: openRisksBlockers,
      tone: "rose",
      upIsGood: false,
      caption: `${data.blockers.length} blocking`,
    },
  ];

  return (
    <section className="flex w-full flex-col gap-6" aria-label="Program analytics">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Portfolio overview</h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            Select a metric to drill into projects, risks, and draft-ready actions.
          </p>
        </div>
        {usesSampleData ? (
          <span className="badge badge-brand" title="Add projects in chat to replace sample data">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden />
            Sample data
          </span>
        ) : (
          <span className="badge">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
            Live workspace
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {kpiCards.map((k) => (
          <KpiButton
            key={k.id}
            label={k.label}
            value={k.value}
            tone={k.tone}
            caption={k.caption}
            series={kpiSeries(history, k.key)}
            delta={kpiDelta(history, k.key)}
            upIsGood={k.upIsGood}
            active={drillDown === k.id}
            onClick={() => toggleDrill(k.id)}
          />
        ))}
      </div>

      {drillDown ? (
        <div ref={drillRef} className="scroll-mt-4">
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
              onClose={() => setDrillDown(null)}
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
              onClose={() => setDrillDown(null)}
            />
          ) : drillDown === "on-track" ? (
            <OnTrackView
              projects={filterProjects(data, "on-track")}
              onClose={() => setDrillDown(null)}
            />
          ) : (
            <ActiveProjectsTable
              projects={activeRows}
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={toggleSort}
              onClose={() => setDrillDown(null)}
            />
          )}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex lg:col-span-5 xl:col-span-4 [&>section]:w-full">
          <PortfolioHealthCard
            projects={data.projects}
            onSelectStatus={(s) => setDrillDown(s === "on-track" ? "on-track" : "at-risk")}
          />
        </div>
        <div className="flex lg:col-span-7 xl:col-span-8 [&>section]:w-full">
          <DeliveryProgressCard projects={data.projects} />
        </div>
        <div className="flex lg:col-span-6 [&>section]:w-full">
          <ScheduleVarianceCard projects={data.projects} />
        </div>
        <div className="flex lg:col-span-6 [&>section]:w-full">
          <RiskSeverityCard
            risks={data.risks}
            blockers={data.blockers}
            onOpen={() => setDrillDown("open-risks-blockers")}
          />
        </div>
      </div>

      {!drillDown ? <SummaryTable projects={data.projects} onViewAll={() => setDrillDown("active")} /> : null}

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

function pctOf(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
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
  tone,
  caption,
  series,
  delta,
  upIsGood,
  active,
  onClick,
}: {
  label: string;
  value: number;
  tone: Tone;
  caption: string;
  series: number[];
  delta: { change: number; previousDate: string } | null;
  upIsGood: boolean | null;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`kpi-card group flex min-w-0 flex-col p-4 text-left ${active ? "kpi-card--active" : ""}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-[12px] font-medium text-ink-muted">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TONE_HEX[tone] }} aria-hidden />
          <span className="truncate">{label}</span>
        </span>
        <span
          className={`hidden shrink-0 items-center gap-0.5 text-[11px] font-medium text-brand-700 sm:inline-flex ${
            active ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
          } transition-opacity`}
        >
          {active ? "Viewing" : "Details"}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d={active ? "M6 15l6-6 6 6" : "M9 6l6 6-6 6"} />
          </svg>
        </span>
      </span>
      <span className="mt-3 flex items-end justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-[28px] font-semibold leading-none tracking-tight text-ink tabular-nums">
            {value}
          </span>
          <span className="mt-2 block truncate text-[11px] text-ink-muted">{caption}</span>
        </span>
        {series.length >= 2 ? (
          <Sparkline values={series} color={TONE_HEX[tone]} width={84} height={36} className="hidden shrink-0 min-[400px]:block" />
        ) : null}
      </span>
      <span className="mt-3 flex items-center gap-1.5 border-t border-line pt-2.5 text-[11px]">
        {delta ? (
          <>
            <DeltaChip change={delta.change} upIsGood={upIsGood} />
            <span className="truncate text-ink-subtle">vs {formatShortDate(delta.previousDate)}</span>
          </>
        ) : (
          <span className="truncate text-ink-subtle">Trend starts today</span>
        )}
      </span>
    </button>
  );
}

function DeltaChip({ change, upIsGood }: { change: number; upIsGood: boolean | null }) {
  const flat = change === 0;
  const good = upIsGood === null || flat ? null : change > 0 === upIsGood;
  const cls =
    good === null
      ? "bg-surface-muted text-ink-muted border-line"
      : good
        ? "bg-success-soft text-[#047857] border-[#a7f3d0]"
        : "bg-danger-soft text-[#be123c] border-[#fecdd3]";
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-px font-semibold tabular-nums ${cls}`}>
      {flat ? "—" : change > 0 ? "▲" : "▼"} {flat ? "0" : Math.abs(change)}
    </span>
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
    <th aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        className={`-mx-1 inline-flex items-center gap-1 rounded px-1 uppercase tracking-[0.04em] hover:text-ink ${
          active ? "text-ink" : ""
        }`}
        onClick={() => onSort(col)}
      >
        {label}
        <SortGlyph state={active ? sortDir : null} />
      </button>
    </th>
  );
}

function SortGlyph({ state }: { state: "asc" | "desc" | null }) {
  return (
    <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden className="shrink-0">
      <path d="M5 1 8.5 4.5h-7L5 1Z" fill={state === "asc" ? "currentColor" : "#c9c5d6"} />
      <path d="M5 11 1.5 7.5h7L5 11Z" fill={state === "desc" ? "currentColor" : "#c9c5d6"} />
    </svg>
  );
}

function ActiveProjectsTable({
  projects,
  sortKey,
  sortDir,
  onSort,
  onClose,
}: {
  projects: SampleProject[];
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (k: SortKey) => void;
  onClose: () => void;
}) {
  const sortProps = { sortKey, sortDir, onSort };
  return (
    <DrillPanel title="All active projects" count={projects.length} onClose={onClose}>
      <div className="overflow-x-auto">
        <table className="data-table min-w-[920px]">
          <thead>
            <tr>
              <SortTh label="Project" col="name" {...sortProps} />
              <SortTh label="Owner" col="owner" {...sortProps} />
              <SortTh label="Status" col="status" {...sortProps} />
              <SortTh label="Complete" col="completionPct" {...sortProps} />
              <th>Milestone</th>
              <SortTh label="Variance" col="scheduleVarianceDays" {...sortProps} />
              <th>Budget</th>
              <SortTh label="Risks" col="openRisks" {...sortProps} />
              <th>Last update</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((row) => (
              <tr key={row.id}>
                <td className="font-medium">{row.name}</td>
                <td>
                  <OwnerCell name={row.owner.name} />
                </td>
                <td>
                  <TrackPill status={row.status} />
                </td>
                <td>
                  <ProgressCell pct={row.completionPct} />
                </td>
                <td className="text-ink-muted">
                  <span className="text-ink">{row.currentMilestone}</span>
                  <span className="block text-[11px]">Due {row.milestoneDueDate}</span>
                </td>
                <td>
                  <VarianceText days={row.scheduleVarianceDays} />
                </td>
                <td className="tabular-nums">{row.budgetBurnPct}%</td>
                <td className="tabular-nums">
                  {row.openRisks} / {row.openBlockers}
                </td>
                <td className="text-ink-muted tabular-nums">{row.lastUpdate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DrillPanel>
  );
}

function OnTrackView({ projects, onClose }: { projects: SampleProject[]; onClose: () => void }) {
  return (
    <DrillPanel title="On-track projects" count={projects.length} onClose={onClose}>
      <div className="overflow-x-auto">
        <table className="data-table min-w-[720px]">
          <thead>
            <tr>
              <th>Project</th>
              <th>Owner</th>
              <th>Complete</th>
              <th>Next milestone</th>
              <th>Days to milestone</th>
              <th>Health note</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((row) => (
              <tr key={row.id}>
                <td className="font-medium">{row.name}</td>
                <td>
                  <OwnerCell name={row.owner.name} />
                </td>
                <td>
                  <ProgressCell pct={row.completionPct} />
                </td>
                <td>{row.nextMilestone}</td>
                <td className="tabular-nums">{row.daysToMilestone}</td>
                <td className="text-ink-muted">{row.healthNote}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DrillPanel>
  );
}

function AtRiskView({
  projects,
  onDraftEmail,
  onDraftSlack,
  onAskAthena,
  onClose,
}: {
  projects: SampleProject[];
  onDraftEmail: (p: SampleProject) => void;
  onDraftSlack: (p: SampleProject) => void;
  onAskAthena: (p: SampleProject) => void;
  onClose: () => void;
}) {
  return (
    <DrillPanel title="At-risk projects" count={projects.length} onClose={onClose}>
      <ul className="divide-y divide-line">
        {projects.map((p) => (
          <li key={p.id} className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14px] font-semibold text-ink">{p.name}</p>
                <TrackPill status={p.status} />
              </div>
              <p className="mt-1.5 text-[13px] text-ink-muted">
                {p.atRiskReason ?? "Schedule or scope pressure"}
              </p>
              <p className="mt-1 text-[12px] text-ink">
                <span className="font-medium">Impact:</span> {p.atRiskImpact ?? "Delivery date at risk"}
              </p>
              <p className="mt-2 flex items-center gap-2 text-[12px] text-ink-muted">
                <OwnerCell name={p.owner.name} />
                <span aria-hidden>·</span>
                <span>{p.daysAtRisk ?? 0} days at risk</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDraftEmail(p)}>
                Draft email
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDraftSlack(p)}>
                Draft Slack message
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onAskAthena(p)}>
                Ask Athena
              </button>
            </div>
          </li>
        ))}
      </ul>
    </DrillPanel>
  );
}

type RunAction = (
  action: ActionKey,
  ctx: {
    projectName: string;
    owner: SampleProject["owner"];
    statement: string;
    neededByDate: string;
    itemId?: string;
  },
) => void;

function RisksBlockersView({
  risks,
  blockers,
  onPickRisk,
  onPickBlocker,
  runAction,
  onClose,
}: {
  risks: SampleRisk[];
  blockers: SampleBlocker[];
  onPickRisk: (item: SampleRisk) => { primary: ActionKey; all: ActionKey[]; raid: RaidLineItem };
  onPickBlocker: (item: SampleBlocker) => { primary: ActionKey; all: ActionKey[]; raid: RaidLineItem };
  runAction: RunAction;
  onClose: () => void;
}) {
  return (
    <DrillPanel title="Open risks & blockers" count={risks.length + blockers.length} onClose={onClose}>
      <SubHeading>Risks ({risks.length})</SubHeading>
      <RaidList items={risks} pick={(item) => onPickRisk(item)} runAction={runAction} />
      <SubHeading bordered>Blockers ({blockers.length})</SubHeading>
      <RaidList items={blockers} pick={(item) => onPickBlocker(item)} runAction={runAction} />
    </DrillPanel>
  );
}

function SubHeading({ children, bordered = false }: { children: ReactNode; bordered?: boolean }) {
  return (
    <h4
      className={`eyebrow border-b border-line bg-surface-muted px-5 py-2 ${bordered ? "border-t" : ""}`}
    >
      {children}
    </h4>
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
  runAction: RunAction;
}) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const { primary, all } = pick(item);
        const state = getItemActionState(item.id);
        const secondary = all.filter((a) => a !== primary);
        const ctx = {
          projectName: item.projectName,
          owner: item.owner,
          statement: item.statement,
          neededByDate: item.neededByDate,
          itemId: item.id,
        };
        return (
          <li key={item.id} className="px-5 py-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={item.severity} />
                  {state ? (
                    <span
                      className={`badge ${
                        state === "done"
                          ? "border-[#a7f3d0] bg-success-soft text-[#047857]"
                          : "badge-brand"
                      }`}
                    >
                      {state === "done" ? "Done" : "Drafted"}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[13px] font-medium leading-snug text-ink">{item.statement}</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-muted">
                  <span className="font-medium text-ink">{item.projectName}</span>
                  <span aria-hidden>·</span>
                  <span>{item.owner.name}</span>
                  <span aria-hidden>·</span>
                  <span>{item.ageDays}d open</span>
                  <span aria-hidden>·</span>
                  <span>Needed by {item.neededByDate}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2 lg:max-w-[380px] lg:justify-end">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => runAction(primary, ctx)}>
                  {actionLabel(primary)}
                </button>
                {secondary.map((action) => (
                  <button
                    key={action}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => runAction(action, ctx)}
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

function SummaryTable({ projects, onViewAll }: { projects: SampleProject[]; onViewAll: () => void }) {
  return (
    <DrillPanel
      title="Portfolio snapshot"
      count={projects.length}
      action={
        <button type="button" className="btn btn-ghost btn-sm" onClick={onViewAll}>
          View all details
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      }
    >
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Project</th>
              <th className="hidden sm:table-cell">Status</th>
              <th className="hidden md:table-cell">Owner</th>
              <th>Complete</th>
              <th>Open risks</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((row) => (
              <tr key={row.id}>
                <td className="font-medium">{row.name}</td>
                <td className="hidden sm:table-cell">
                  <TrackPill status={row.status} />
                </td>
                <td className="hidden md:table-cell">
                  <OwnerCell name={row.owner.name} />
                </td>
                <td>
                  <ProgressCell pct={row.completionPct} />
                </td>
                <td className="tabular-nums">{row.openRisks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DrillPanel>
  );
}

function DrillPanel({
  title,
  count,
  action,
  onClose,
  children,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="card overflow-hidden motion-safe:animate-fade-in">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
          {title}
          {typeof count === "number" ? <span className="badge tabular-nums">{count}</span> : null}
        </h3>
        {onClose ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
            Close drill-down
          </button>
        ) : (
          action
        )}
      </div>
      {children}
    </div>
  );
}

function ProgressCell({ pct }: { pct: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#f1eff6]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-brand-600 to-[#3b82f6]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[12px] font-medium tabular-nums">{pct}%</span>
    </div>
  );
}

function OwnerCell({ name }: { name: string }) {
  const initials = name
    .split(/[\s.]+/)
    .filter(Boolean)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="inline-flex items-center gap-2 text-ink-muted">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[9px] font-semibold text-brand-800">
        {initials}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

function VarianceText({ days }: { days: number }) {
  const cls = days < 0 ? "text-[#047857]" : days === 0 ? "text-ink-muted" : days <= 7 ? "text-[#b45309]" : "text-[#be123c]";
  return (
    <span className={`font-medium tabular-nums ${cls}`}>
      {days > 0 ? `+${days}d` : `${days}d`}
    </span>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    High: "border-[#fecdd3] bg-danger-soft text-[#be123c]",
    Med: "border-[#fde68a] bg-warning-soft text-[#b45309]",
    Low: "border-line bg-surface-muted text-ink-muted",
  };
  return <span className={`badge ${map[severity] ?? map.Low}`}>{severity === "Med" ? "Medium" : severity}</span>;
}

function TrackPill({ status }: { status: SampleProject["status"] }) {
  const map = {
    "on-track": {
      label: "On track",
      className: "bg-success-soft text-[#047857] border-[#a7f3d0]",
      dot: "bg-emerald-500",
    },
    "at-risk": {
      label: "At risk",
      className: "bg-warning-soft text-[#b45309] border-[#fde68a]",
      dot: "bg-amber-500",
    },
    "off-track": {
      label: "Off track",
      className: "bg-danger-soft text-[#be123c] border-[#fecdd3]",
      dot: "bg-rose-500",
    },
  };
  const s = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${s.className}`}>
      <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${s.dot}`} aria-hidden />
      {s.label}
    </span>
  );
}
