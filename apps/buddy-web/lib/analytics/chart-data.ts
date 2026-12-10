import type {
  ProjectTrackStatus,
  SampleBlocker,
  SampleProject,
  SampleRisk,
  Severity,
} from "@/lib/analytics/sample-data";

export const STATUS_ORDER: readonly ProjectTrackStatus[] = [
  "on-track",
  "at-risk",
  "off-track",
];

export const STATUS_LABEL: Record<ProjectTrackStatus, string> = {
  "on-track": "On track",
  "at-risk": "At risk",
  "off-track": "Off track",
};

export const STATUS_COLOR: Record<ProjectTrackStatus, string> = {
  "on-track": "#10b981",
  "at-risk": "#f59e0b",
  "off-track": "#f43f5e",
};

export const SEVERITY_ORDER: readonly Severity[] = ["High", "Med", "Low"];

export type StatusSlice = {
  status: ProjectTrackStatus;
  label: string;
  color: string;
  count: number;
  pct: number;
};

export function portfolioHealthBreakdown(projects: readonly SampleProject[]): StatusSlice[] {
  const total = projects.length;
  return STATUS_ORDER.map((status) => {
    const count = projects.filter((p) => p.status === status).length;
    return {
      status,
      label: STATUS_LABEL[status],
      color: STATUS_COLOR[status],
      count,
      pct: total === 0 ? 0 : Math.round((count / total) * 100),
    };
  });
}

export type DonutSegment = {
  key: string;
  color: string;
  /** Length of the visible arc, in the same units as the circumference. */
  length: number;
  /** stroke-dashoffset that places this arc after the previous ones. */
  offset: number;
};

/**
 * Converts counts into stroke-dasharray segments for an SVG circle. A small gap
 * separates adjacent non-empty segments so slices stay distinguishable.
 */
export function donutSegments(
  slices: readonly { key: string; color: string; count: number }[],
  circumference: number,
  gap = 0,
): DonutSegment[] {
  const total = slices.reduce((n, s) => n + s.count, 0);
  if (total === 0 || circumference <= 0) return [];
  const visible = slices.filter((s) => s.count > 0);
  const gapLen = visible.length > 1 ? gap : 0;
  let consumed = 0;
  return visible.map((s) => {
    const share = (s.count / total) * circumference;
    const length = Math.max(0, share - gapLen);
    const segment = { key: s.key, color: s.color, length, offset: consumed === 0 ? 0 : -consumed };
    consumed += share;
    return segment;
  });
}

export type SeverityRow = {
  severity: Severity;
  risks: number;
  blockers: number;
  total: number;
};

export function raidBySeverity(
  risks: readonly Pick<SampleRisk, "severity">[],
  blockers: readonly Pick<SampleBlocker, "severity">[],
): SeverityRow[] {
  return SEVERITY_ORDER.map((severity) => {
    const r = risks.filter((x) => x.severity === severity).length;
    const b = blockers.filter((x) => x.severity === severity).length;
    return { severity, risks: r, blockers: b, total: r + b };
  });
}

export type VarianceTone = "ahead" | "on-time" | "behind" | "critical";

export function varianceTone(days: number): VarianceTone {
  if (days < 0) return "ahead";
  if (days === 0) return "on-time";
  if (days <= 7) return "behind";
  return "critical";
}

export type VarianceRow = {
  id: string;
  name: string;
  days: number;
  tone: VarianceTone;
};

/** Projects ordered from most behind to most ahead. */
export function scheduleVarianceRows(projects: readonly SampleProject[]): VarianceRow[] {
  return projects
    .map((p) => ({
      id: p.id,
      name: p.name,
      days: p.scheduleVarianceDays,
      tone: varianceTone(p.scheduleVarianceDays),
    }))
    .sort((a, b) => b.days - a.days || a.name.localeCompare(b.name));
}

/** Symmetric axis bound so bars on both sides of zero share a scale. */
export function varianceAxisMax(rows: readonly VarianceRow[], minimum = 5): number {
  const peak = rows.reduce((m, r) => Math.max(m, Math.abs(r.days)), 0);
  const bound = Math.max(minimum, peak);
  return Math.ceil(bound / 5) * 5;
}

export type DeliveryRow = {
  id: string;
  name: string;
  status: ProjectTrackStatus;
  completionPct: number;
  budgetBurnPct: number;
  /** Positive when budget is being spent faster than work is completing. */
  burnGap: number;
  overBurn: boolean;
};

export const OVER_BURN_THRESHOLD = 10;

export function deliveryRows(projects: readonly SampleProject[]): DeliveryRow[] {
  return projects.map((p) => {
    const completionPct = clampPct(p.completionPct);
    const budgetBurnPct = clampPct(p.budgetBurnPct);
    const burnGap = budgetBurnPct - completionPct;
    return {
      id: p.id,
      name: p.name,
      status: p.status,
      completionPct,
      budgetBurnPct,
      burnGap,
      overBurn: burnGap >= OVER_BURN_THRESHOLD,
    };
  });
}

export type BudgetSummary = {
  avgCompletion: number;
  avgBurn: number;
  overBurnCount: number;
  /** Completion earned per point of budget burned (1.0 = in step). */
  efficiency: number | null;
};

export function budgetSummary(projects: readonly SampleProject[]): BudgetSummary {
  const rows = deliveryRows(projects);
  if (rows.length === 0) {
    return { avgCompletion: 0, avgBurn: 0, overBurnCount: 0, efficiency: null };
  }
  const avgCompletion = Math.round(
    rows.reduce((n, r) => n + r.completionPct, 0) / rows.length,
  );
  const avgBurn = Math.round(rows.reduce((n, r) => n + r.budgetBurnPct, 0) / rows.length);
  return {
    avgCompletion,
    avgBurn,
    overBurnCount: rows.filter((r) => r.overBurn).length,
    efficiency: avgBurn === 0 ? null : Math.round((avgCompletion / avgBurn) * 100) / 100,
  };
}

export type SparklineGeometry = {
  line: string;
  area: string;
  last: { x: number; y: number } | null;
};

/** SVG path data for a sparkline that fits inside width × height. */
export function sparklinePath(
  values: readonly number[],
  width: number,
  height: number,
  pad = 2,
): SparklineGeometry {
  if (values.length === 0) return { line: "", area: "", last: null };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  const innerH = height - pad * 2;
  const stepX = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0;
  const points = values.map((v, i) => {
    const x = values.length > 1 ? pad + i * stepX : width / 2;
    const y = range === 0 ? height / 2 : pad + innerH - ((v - min) / range) * innerH;
    return { x: round2(x), y: round2(y) };
  });
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  const area = `${line} L${last.x} ${height} L${first.x} ${height} Z`;
  return { line, area, last };
}

function clampPct(n: number): number {
  return Math.min(100, Math.max(0, Math.round(n)));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
