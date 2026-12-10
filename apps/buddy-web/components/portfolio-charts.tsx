import {
  budgetSummary,
  deliveryRows,
  donutSegments,
  portfolioHealthBreakdown,
  raidBySeverity,
  scheduleVarianceRows,
  sparklinePath,
  STATUS_COLOR,
  varianceAxisMax,
  type VarianceTone,
} from "@/lib/analytics/chart-data";
import type {
  ProjectTrackStatus,
  SampleBlocker,
  SampleProject,
  SampleRisk,
  Severity,
} from "@/lib/analytics/sample-data";
import type { ReactNode } from "react";

export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card flex min-w-0 flex-col ${className}`} aria-label={title}>
      <header className="card-header">
        <div className="min-w-0">
          <h3 className="card-title">{title}</h3>
          {subtitle ? <p className="card-subtitle">{subtitle}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className="min-w-0 flex-1 px-5 pb-5">{children}</div>
    </section>
  );
}

export function Sparkline({
  values,
  color = "#7c3aed",
  width = 96,
  height = 32,
  className = "",
}: {
  values: readonly number[];
  color?: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  const geo = sparklinePath(values, width, height, 3);
  if (!geo.last) return null;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-hidden
      focusable="false"
    >
      <path d={geo.area} fill={color} fillOpacity={0.1} />
      <path
        d={geo.line}
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={geo.last.x} cy={geo.last.y} r={2.75} fill="#fff" stroke={color} strokeWidth={1.75} />
    </svg>
  );
}

export function Donut({
  slices,
  size = 136,
  thickness = 16,
  center,
}: {
  slices: readonly { key: string; color: string; count: number }[];
  size?: number;
  thickness?: number;
  center?: ReactNode;
}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const segments = donutSegments(slices, c, slices.filter((s) => s.count > 0).length > 1 ? 3 : 0);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden focusable="false">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1eff6" strokeWidth={thickness} />
          {segments.map((s) => (
            <circle
              key={s.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={thickness}
              strokeDasharray={`${s.length} ${c - s.length}`}
              strokeDashoffset={s.offset}
              strokeLinecap="butt"
            />
          ))}
        </g>
      </svg>
      {center ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {center}
        </div>
      ) : null}
    </div>
  );
}

export function PortfolioHealthCard({
  projects,
  onSelectStatus,
  compact = false,
}: {
  projects: readonly SampleProject[];
  onSelectStatus?: (status: ProjectTrackStatus) => void;
  compact?: boolean;
}) {
  const slices = portfolioHealthBreakdown(projects);
  const summary = slices.map((s) => `${s.count} ${s.label.toLowerCase()}`).join(", ");
  const body = (
    <div
      className={`flex gap-4 ${
        compact
          ? "flex-col items-center"
          : "flex-col items-center sm:flex-row sm:items-center lg:flex-col lg:items-center xl:flex-row"
      }`}
    >
      <div role="img" aria-label={`Portfolio health: ${summary}`}>
        <Donut
          size={compact ? 104 : 136}
          thickness={compact ? 12 : 16}
          slices={slices.map((s) => ({ key: s.status, color: s.color, count: s.count }))}
          center={
            <>
              <span className={`${compact ? "text-[20px]" : "text-[26px]"} font-semibold leading-none tracking-tight text-ink tabular-nums`}>
                {projects.length}
              </span>
              <span className="mt-1 text-[11px] text-ink-muted">projects</span>
            </>
          }
        />
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1">
        {slices.map((s) => {
          const inner = (
            <>
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-left text-[13px] text-ink">{s.label}</span>
              <span className="text-[13px] font-semibold text-ink tabular-nums">{s.count}</span>
              <span className="w-10 text-right text-[12px] text-ink-muted tabular-nums">{s.pct}%</span>
            </>
          );
          return (
            <li key={s.status}>
              {onSelectStatus ? (
                <button
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-brand-50"
                  onClick={() => onSelectStatus(s.status)}
                  aria-label={`Show ${s.label.toLowerCase()} projects`}
                >
                  {inner}
                </button>
              ) : (
                <div className="flex items-center gap-2.5 px-2 py-1">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
  if (compact) return body;
  return (
    <ChartCard title="Portfolio health" subtitle="Projects by delivery status">
      {body}
    </ChartCard>
  );
}

export function DeliveryProgressCard({ projects }: { projects: readonly SampleProject[] }) {
  const rows = deliveryRows(projects);
  const summary = budgetSummary(projects);
  return (
    <ChartCard
      title="Delivery progress & budget burn"
      subtitle="Work completed vs. budget consumed per project"
      action={
        <div className="hidden items-center gap-3 text-[11px] text-ink-muted sm:flex">
          <LegendSwatch className="bg-gradient-to-r from-brand-600 to-[#3b82f6]">Complete</LegendSwatch>
          <LegendSwatch className="bg-brand-200">Budget burned</LegendSwatch>
        </div>
      }
    >
      <dl className="mb-4 grid grid-cols-3 gap-2">
        <MiniStat label="Avg. complete" value={`${summary.avgCompletion}%`} />
        <MiniStat label="Avg. budget burn" value={`${summary.avgBurn}%`} />
        <MiniStat
          label="Burn ahead of progress"
          value={String(summary.overBurnCount)}
          tone={summary.overBurnCount > 0 ? "warning" : "default"}
        />
      </dl>
      <ul className="space-y-3.5">
        {rows.map((r) => (
          <li key={r.id} className="min-w-0">
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[r.status] }} aria-hidden />
                <span className="truncate text-[13px] font-medium text-ink">{r.name}</span>
                {r.overBurn ? (
                  <span className="hidden rounded-full bg-warning-soft px-1.5 py-px text-[10px] font-medium text-[#92400e] sm:inline">
                    Burn +{r.burnGap} pts
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 text-[12px] text-ink-muted tabular-nums">
                <span className="font-semibold text-ink">{r.completionPct}%</span> · {r.budgetBurnPct}% burned
              </span>
            </div>
            <div
              className="space-y-1"
              role="img"
              aria-label={`${r.name}: ${r.completionPct}% complete, ${r.budgetBurnPct}% of budget burned`}
            >
              <Bar pct={r.completionPct} className="h-2 bg-gradient-to-r from-brand-600 to-[#3b82f6]" />
              <Bar pct={r.budgetBurnPct} className="h-1 bg-brand-200" track="bg-transparent" />
            </div>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

const VARIANCE_COLOR: Record<VarianceTone, string> = {
  ahead: "#10b981",
  "on-time": "#a78bfa",
  behind: "#f59e0b",
  critical: "#f43f5e",
};

export function ScheduleVarianceCard({ projects }: { projects: readonly SampleProject[] }) {
  const rows = scheduleVarianceRows(projects);
  const max = varianceAxisMax(rows);
  const behind = rows.filter((r) => r.days > 0).length;
  return (
    <ChartCard
      title="Schedule variance"
      subtitle={behind === 0 ? "Every project is on or ahead of plan" : `${behind} of ${rows.length} projects behind plan`}
    >
      <ul className="space-y-2.5">
        {rows.map((r) => {
          const width = (Math.min(Math.abs(r.days), max) / max) * 50;
          const label = r.days > 0 ? `+${r.days}d` : `${r.days}d`;
          return (
            <li key={r.id} className="grid grid-cols-[minmax(0,7.5rem)_1fr_3rem] items-center gap-3 sm:grid-cols-[minmax(0,9rem)_1fr_3rem]">
              <span className="truncate text-[13px] text-ink">{r.name}</span>
              <div
                className="relative h-6 rounded-md bg-surface-muted"
                role="img"
                aria-label={`${r.name}: ${r.days === 0 ? "on schedule" : r.days > 0 ? `${r.days} days behind` : `${-r.days} days ahead`}`}
              >
                <span className="absolute inset-y-0 left-1/2 w-px bg-line-strong" aria-hidden />
                {r.days === 0 ? (
                  <span
                    className="absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
                    style={{ background: VARIANCE_COLOR["on-time"] }}
                    aria-hidden
                  />
                ) : (
                  <span
                    className={`absolute top-1 bottom-1 ${r.days > 0 ? "rounded-r-[4px]" : "rounded-l-[4px]"}`}
                    style={{
                      background: VARIANCE_COLOR[r.tone],
                      width: `${Math.max(width, 1.5)}%`,
                      left: r.days > 0 ? "50%" : `${50 - Math.max(width, 1.5)}%`,
                    }}
                    aria-hidden
                  />
                )}
              </div>
              <span
                className="text-right text-[12px] font-semibold tabular-nums"
                style={{ color: r.tone === "on-time" ? "var(--color-ink-muted)" : r.tone === "ahead" ? "#047857" : r.tone === "behind" ? "#b45309" : "#be123c" }}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 grid grid-cols-[minmax(0,7.5rem)_1fr_3rem] items-center gap-3 text-[11px] text-ink-subtle sm:grid-cols-[minmax(0,9rem)_1fr_3rem]">
        <span className="text-right">Ahead</span>
        <div className="flex justify-between tabular-nums">
          <span>−{max}d</span>
          <span>0</span>
          <span>+{max}d</span>
        </div>
        <span>Behind</span>
      </div>
    </ChartCard>
  );
}

const SEVERITY_TONE: Record<Severity, { dot: string; label: string }> = {
  High: { dot: "#f43f5e", label: "High" },
  Med: { dot: "#f59e0b", label: "Medium" },
  Low: { dot: "#94a3b8", label: "Low" },
};

export function RiskSeverityCard({
  risks,
  blockers,
  onOpen,
}: {
  risks: readonly SampleRisk[];
  blockers: readonly SampleBlocker[];
  onOpen?: () => void;
}) {
  const rows = raidBySeverity(risks, blockers);
  const peak = Math.max(1, ...rows.map((r) => r.total));
  const total = risks.length + blockers.length;
  const high = rows.find((r) => r.severity === "High")?.total ?? 0;
  return (
    <ChartCard
      title="Risks & blockers by severity"
      subtitle={`${total} open · ${high} high severity`}
      action={
        onOpen ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onOpen}>
            View all
            <ArrowRight />
          </button>
        ) : undefined
      }
    >
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.severity} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-3">
            <span className="flex items-center gap-2 text-[13px] text-ink">
              <span className="h-2 w-2 rounded-full" style={{ background: SEVERITY_TONE[r.severity].dot }} aria-hidden />
              {SEVERITY_TONE[r.severity].label}
            </span>
            <div
              className="flex h-6 overflow-hidden rounded-md bg-surface-muted"
              role="img"
              aria-label={`${SEVERITY_TONE[r.severity].label} severity: ${r.risks} risks, ${r.blockers} blockers`}
            >
              {r.risks > 0 ? (
                <span
                  className="flex h-full items-center justify-center bg-brand-400 text-[10px] font-semibold text-white"
                  style={{ width: `${(r.risks / peak) * 100}%` }}
                >
                  {r.risks}
                </span>
              ) : null}
              {r.blockers > 0 ? (
                <span
                  className="flex h-full items-center justify-center bg-brand-800 text-[10px] font-semibold text-white"
                  style={{ width: `${(r.blockers / peak) * 100}%` }}
                >
                  {r.blockers}
                </span>
              ) : null}
            </div>
            <span className="text-right text-[13px] font-semibold text-ink tabular-nums">{r.total}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-4 border-t border-line pt-3 text-[11px] text-ink-muted">
        <LegendSwatch className="bg-brand-400">Risks ({risks.length})</LegendSwatch>
        <LegendSwatch className="bg-brand-800">Blockers ({blockers.length})</LegendSwatch>
      </div>
    </ChartCard>
  );
}

function Bar({ pct, className, track = "bg-[#f1eff6]" }: { pct: number; className: string; track?: string }) {
  return (
    <div className={`w-full overflow-hidden rounded-full ${track}`}>
      <div className={`rounded-full ${className}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "warning";
}) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface-muted px-3 py-2">
      <dt className="truncate text-[11px] text-ink-muted">{label}</dt>
      <dd className={`mt-0.5 text-[15px] font-semibold tabular-nums ${tone === "warning" ? "text-[#b45309]" : "text-ink"}`}>
        {value}
      </dd>
    </div>
  );
}

function LegendSwatch({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-[2px] ${className}`} aria-hidden />
      {children}
    </span>
  );
}

function ArrowRight() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
