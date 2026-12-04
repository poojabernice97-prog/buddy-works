import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildProgramAnalyticsDashboard } from "../lib/analytics-dashboard";

describe("analytics dashboard builder", () => {
  it("uses sample data when workspace is empty", () => {
    const dash = buildProgramAnalyticsDashboard({
      projects: [],
      raidByProject: {},
      decisionsByProject: {},
    });
    assert.equal(dash.usesSampleData, true);
    assert.ok(dash.projects.length >= 4);
    assert.equal(dash.kpis.activeProjects, 4);
    assert.ok(dash.projects.some((p) => p.name.includes("Checkout")));
  });

  it("reflects real workspace metrics when projects exist", () => {
    const dash = buildProgramAnalyticsDashboard({
      projects: [
        { id: "p1", name: "Real Alpha", goal: "Ship Q1" },
        { id: "p2", name: "Real Beta", goal: null },
      ],
      raidByProject: {
        p1: [
          { id: "r1", kind: "risk", title: "Latency", status: "open" },
          { id: "r2", kind: "risk", title: "Vendor", status: "open" },
          { id: "r3", kind: "risk", title: "Scope", status: "open" },
        ],
        p2: [
          { id: "b1", kind: "issue", title: "Blocked env", status: "blocked" },
        ],
      },
      decisionsByProject: {
        p1: [{ id: "d1", decision: "Defer mobile" }],
      },
    });
    assert.equal(dash.usesSampleData, false);
    assert.equal(dash.kpis.activeProjects, 2);
    assert.equal(dash.projects.find((p) => p.id === "p1")?.openRisks, 3);
    assert.equal(dash.projects.find((p) => p.id === "p2")?.status, "blocked");
    assert.equal(dash.kpis.openDecisions, 1);
  });
});