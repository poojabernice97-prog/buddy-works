import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDraftForAction,
  encodeMailto,
  pickRecommendedAction,
  raidItemFromBlocker,
  raidItemFromRisk,
} from "../lib/actions/drafts";
import { SAMPLE_PORTFOLIO } from "../lib/analytics/sample-data";

describe("draft builder", () => {
  it("produces email subject and body with recipient for escalation", () => {
    const project = SAMPLE_PORTFOLIO.projects[1];
    const draft = buildDraftForAction("draft_escalation_email", {
      projectName: project.name,
      owner: project.owner,
      statement: "Security review delayed",
      neededByDate: "2026-12-10",
    });
    assert.equal(draft.kind, "email");
    if (draft.kind !== "email") return;
    assert.ok(draft.subject.includes(project.name));
    assert.ok(draft.body.includes("Security review delayed"));
    assert.ok(draft.to.includes("@"));
  });

  it("produces Slack recipient and concise body", () => {
    const risk = SAMPLE_PORTFOLIO.risks[0];
    const draft = buildDraftForAction("draft_slack_nudge", {
      projectName: risk.projectName,
      owner: risk.owner,
      statement: risk.statement,
      neededByDate: risk.neededByDate,
    });
    assert.equal(draft.kind, "slack");
    if (draft.kind !== "slack") return;
    assert.equal(draft.recipient, risk.owner.slackHandle);
    assert.ok(draft.body.includes(risk.projectName));
  });

  it("builds a valid encoded mailto link", () => {
    const draft = buildDraftForAction("draft_email", {
      projectName: "Test",
      owner: SAMPLE_PORTFOLIO.projects[0].owner,
      statement: "Hello world",
      neededByDate: "2026-12-01",
    });
    assert.equal(draft.kind, "email");
    if (draft.kind !== "email") return;
    const link = encodeMailto(draft);
    assert.ok(link.startsWith("mailto:"));
    assert.ok(link.includes("subject="));
    assert.ok(link.includes("body="));
    assert.ok(decodeURIComponent(link).includes("Hello world"));
  });
});

describe("recommended action picker", () => {
  it("escalates high-severity aged blockers", () => {
    const blocker = SAMPLE_PORTFOLIO.blockers[0];
    const item = raidItemFromBlocker(blocker);
    assert.equal(pickRecommendedAction(item), "draft_escalation_email");
  });

  it("nudges on Slack for low-severity risks", () => {
    const risk = SAMPLE_PORTFOLIO.risks.find((r) => r.severity === "Low");
    assert.ok(risk);
    const item = raidItemFromRisk(risk!);
    assert.equal(pickRecommendedAction(item), "draft_slack_nudge");
  });
});