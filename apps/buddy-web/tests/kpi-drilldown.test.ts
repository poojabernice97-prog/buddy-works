import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPortfolioDrillDown,
  filterProjects,
  kpiMatchesDrillDown,
} from "../lib/analytics/kpi-drilldown";

describe("KPI drill-down filters", () => {
  it("sample data counts match drill-down rows", () => {
    const data = buildPortfolioDrillDown(null);
    assert.equal(data.usesSampleData, true);
    assert.ok(kpiMatchesDrillDown(data));
    assert.equal(data.kpis.activeProjects, filterProjects(data, "active").length);
    assert.equal(data.kpis.onTrack, filterProjects(data, "on-track").length);
    assert.equal(data.kpis.atRisk, filterProjects(data, "at-risk").length);
    assert.equal(
      data.kpis.openRisksBlockers,
      data.risks.length + data.blockers.length,
    );
  });

  it("empty workspace uses sample portfolio", () => {
    const data = buildPortfolioDrillDown({
      projects: [],
      raidByProject: {},
      decisionsByProject: {},
    });
    assert.equal(data.usesSampleData, true);
    assert.equal(data.kpis.activeProjects, 4);
  });
});