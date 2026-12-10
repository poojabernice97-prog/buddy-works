import type { PortfolioDrillDown } from "@/lib/analytics/kpi-drilldown";

export const KPI_HISTORY_KEY = "buddy-web-kpi-history-v1";
export const KPI_HISTORY_MAX_POINTS = 12;

export type KpiKey = keyof PortfolioDrillDown["kpis"];

export type KpiSnapshot = { date: string } & PortfolioDrillDown["kpis"];

/**
 * Records today's KPI values. A snapshot for the same date replaces the earlier
 * one so the series holds at most one point per day.
 */
export function appendKpiSnapshot(
  history: readonly KpiSnapshot[],
  kpis: PortfolioDrillDown["kpis"],
  date: string,
  max = KPI_HISTORY_MAX_POINTS,
): KpiSnapshot[] {
  const withoutToday = history.filter((s) => s.date !== date);
  const next = [...withoutToday, { date, ...kpis }].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  return next.slice(-max);
}

export function kpiSeries(history: readonly KpiSnapshot[], key: KpiKey): number[] {
  return history.map((s) => s[key]);
}

export type KpiDelta = {
  change: number;
  previousDate: string;
};

export function kpiDelta(history: readonly KpiSnapshot[], key: KpiKey): KpiDelta | null {
  if (history.length < 2) return null;
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  return { change: last[key] - prev[key], previousDate: prev.date };
}

export function parseKpiHistory(raw: string | null): KpiSnapshot[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSnapshot);
  } catch {
    return [];
  }
}

export function loadKpiHistory(): KpiSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    return parseKpiHistory(localStorage.getItem(KPI_HISTORY_KEY));
  } catch {
    return [];
  }
}

export function saveKpiHistory(history: readonly KpiSnapshot[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KPI_HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Storage full or blocked: trends are a nice-to-have.
  }
}

export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function isSnapshot(value: unknown): value is KpiSnapshot {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.date === "string" &&
    typeof v.activeProjects === "number" &&
    typeof v.onTrack === "number" &&
    typeof v.atRisk === "number" &&
    typeof v.openRisksBlockers === "number"
  );
}
