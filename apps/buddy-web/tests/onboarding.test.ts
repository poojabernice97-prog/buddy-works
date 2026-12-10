import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appendKpiSnapshot,
  kpiDelta,
  kpiSeries,
  parseKpiHistory,
  type KpiSnapshot,
} from "../lib/analytics/kpi-history";
import {
  clampStepIndex,
  createOnboardingRecord,
  isLastStep,
  isOnboardingComplete,
  nextStepIndex,
  ONBOARDING_STEP_COUNT,
  onboardingStorageKey,
  parseOnboardingRecord,
  prevStepIndex,
  stepProgress,
} from "../lib/onboarding";

const kpis = {
  activeProjects: 4,
  onTrack: 2,
  atRisk: 2,
  openRisksBlockers: 11,
};

describe("onboarding state", () => {
  it("scopes the storage key to a user and falls back when unknown", () => {
    assert.equal(onboardingStorageKey("user-1"), "buddy-web-onboarding-v1:user-1");
    assert.equal(onboardingStorageKey(null), "buddy-web-onboarding-v1");
  });

  it("treats a stored record or profile timestamp as complete", () => {
    const record = createOnboardingRecord(false, new Date("2026-12-10T00:00:00.000Z"));
    assert.equal(record.completedAt, "2026-12-10T00:00:00.000Z");
    assert.equal(record.skipped, false);
    assert.equal(isOnboardingComplete({ stored: record, metadataValue: undefined }), true);
    assert.equal(
      isOnboardingComplete({ stored: null, metadataValue: "2026-12-01T00:00:00.000Z" }),
      true,
    );
    assert.equal(isOnboardingComplete({ stored: null, metadataValue: "" }), false);
    assert.equal(isOnboardingComplete({ stored: null }), false);
  });

  it("rejects malformed stored records", () => {
    assert.equal(parseOnboardingRecord(null), null);
    assert.equal(parseOnboardingRecord("not-json"), null);
    assert.equal(parseOnboardingRecord("{}"), null);
    const record = createOnboardingRecord(true, new Date("2026-12-10T00:00:00.000Z"));
    assert.deepEqual(parseOnboardingRecord(JSON.stringify(record)), record);
  });

  it("clamps step navigation inside the tour", () => {
    assert.equal(ONBOARDING_STEP_COUNT, 5);
    assert.equal(clampStepIndex(-3), 0);
    assert.equal(clampStepIndex(99), 4);
    assert.equal(clampStepIndex(Number.NaN), 0);
    assert.equal(nextStepIndex(4), 4);
    assert.equal(prevStepIndex(0), 0);
    assert.equal(isLastStep(4), true);
    assert.equal(isLastStep(0), false);
    assert.equal(stepProgress(0), 0.2);
    assert.equal(stepProgress(4), 1);
  });
});

describe("kpi history", () => {
  it("replaces the same day and keeps the series capped", () => {
    const first = appendKpiSnapshot([], kpis, "2026-12-09");
    const replaced = appendKpiSnapshot(first, { ...kpis, onTrack: 3 }, "2026-12-09");
    assert.equal(replaced.length, 1);
    assert.equal(replaced[0].onTrack, 3);

    let history: KpiSnapshot[] = [];
    for (let day = 1; day <= 14; day += 1) {
      history = appendKpiSnapshot(history, kpis, `2026-11-${String(day).padStart(2, "0")}`, 12);
    }
    assert.equal(history.length, 12);
    assert.equal(history[0].date, "2026-11-03");
    assert.equal(history[history.length - 1].date, "2026-11-14");
  });

  it("reads a delta only after a second snapshot", () => {
    const history = appendKpiSnapshot(appendKpiSnapshot([], kpis, "2026-12-01"), {
      ...kpis,
      openRisksBlockers: 8,
    }, "2026-12-08");
    assert.deepEqual(kpiSeries(history, "openRisksBlockers"), [11, 8]);
    assert.deepEqual(kpiDelta(history, "openRisksBlockers"), {
      change: -3,
      previousDate: "2026-12-01",
    });
    assert.equal(kpiDelta([history[0]], "onTrack"), null);
  });

  it("drops snapshots that are not the expected shape", () => {
    const raw = JSON.stringify([
      { date: "2026-12-01", ...kpis },
      { date: "bad" },
      null,
      "nope",
    ]);
    const parsed = parseKpiHistory(raw);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].date, "2026-12-01");
    assert.deepEqual(parseKpiHistory("[]"), []);
    assert.deepEqual(parseKpiHistory("{"), []);
  });
});
