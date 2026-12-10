import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  budgetSummary,
  deliveryRows,
  donutSegments,
  portfolioHealthBreakdown,
  raidBySeverity,
  scheduleVarianceRows,
  sparklinePath,
  varianceAxisMax,
} from "../lib/analytics/chart-data";
import { buildPortfolioDrillDown } from "../lib/analytics/kpi-drilldown";
import { SAMPLE_KPI_HISTORY, SAMPLE_PORTFOLIO } from "../lib/analytics/sample-data";

describe("portfolio chart data", () => {
  const data = buildPortfolioDrillDown(null);

  it("breaks sample projects into status slices that sum to the portfolio", () => {
    const slices = portfolioHealthBreakdown(data.projects);
    assert.equal(
      slices.reduce((n, s) => n + s.count, 0),
      data.projects.length,
    );
    assert.equal(
      slices.reduce((n, s) => n + s.pct, 0),
      100,
    );
    assert.deepEqual(
      slices.map((s) => s.status),
      ["on-track", "at-risk", "off-track"],
    );
    assert.equal(slices[0].count, data.kpis.onTrack);
  });

  it("keeps the sample sparkline's latest point aligned with today's KPIs", () => {
    const last = SAMPLE_KPI_HISTORY[SAMPLE_KPI_HISTORY.length - 1];
    assert.equal(last.activeProjects, data.kpis.activeProjects);
    assert.equal(last.onTrack, data.kpis.onTrack);
    assert.equal(last.atRisk, data.kpis.atRisk);
    assert.equal(last.openRisksBlockers, data.kpis.openRisksBlockers);
  });

  it("turns counts into donut arcs that fit the circumference", () => {
    const slices = portfolioHealthBreakdown(SAMPLE_PORTFOLIO.projects);
    const circumference = 300;
    const gap = 4;
    const segments = donutSegments(
      slices.map((s) => ({ key: s.status, color: s.color, count: s.count })),
      circumference,
      gap,
    );
    assert.equal(segments.length, 3);
    const used = segments.reduce((n, s) => n + s.length, 0);
    assert.ok(used > 0);
    assert.ok(used <= circumference - gap * (segments.length - 1) + 0.01);
    assert.equal(segments[0].offset, 0);
    assert.ok(segments[1].offset < 0);
    assert.deepEqual(donutSegments([], circumference), []);
    assert.deepEqual(
      donutSegments([{ key: "a", color: "#000", count: 0 }], circumference),
      [],
    );
  });

  it("orders schedule variance from most behind to most ahead", () => {
    const rows = scheduleVarianceRows(SAMPLE_PORTFOLIO.projects);
    const days = rows.map((r) => r.days);
    assert.deepEqual(days, [...days].sort((a, b) => b - a));
    assert.equal(rows[0].tone, "critical");
    assert.equal(rows[rows.length - 1].tone, "ahead");
    assert.equal(varianceAxisMax(rows), 20);
    assert.equal(varianceAxisMax([]), 5);
  });

  it("flags budget burned ahead of completion", () => {
    const rows = deliveryRows(SAMPLE_PORTFOLIO.projects);
    assert.equal(rows.length, SAMPLE_PORTFOLIO.projects.length);
    assert.ok(rows.every((r) => r.completionPct >= 0 && r.completionPct <= 100));
    const summary = budgetSummary(SAMPLE_PORTFOLIO.projects);
    assert.equal(summary.overBurnCount, rows.filter((r) => r.overBurn).length);
    assert.ok(summary.efficiency !== null && summary.efficiency > 0);
    assert.equal(budgetSummary([]).efficiency, null);
  });

  it("counts risks and blockers by severity", () => {
    const rows = raidBySeverity(data.risks, data.blockers);
    assert.equal(
      rows.reduce((n, r) => n + r.risks, 0),
      data.risks.length,
    );
    assert.equal(
      rows.reduce((n, r) => n + r.blockers, 0),
      data.blockers.length,
    );
    assert.ok(rows.find((r) => r.severity === "High")!.total >= 1);
  });

  it("draws a sparkline inside its box, rising as values rise", () => {
    const geo = sparklinePath([1, 2, 3, 4], 80, 24, 2);
    assert.ok(geo.line.startsWith("M"));
    assert.ok(geo.last);
    assert.ok(geo.last.y < 12);
    const flat = sparklinePath([3, 3, 3], 80, 24);
    assert.ok(flat.last);
    assert.equal(flat.last.y, 12);
    assert.equal(sparklinePath([], 80, 24).line, "");
  });
});
