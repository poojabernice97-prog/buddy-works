import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BOT_RAIL_WIDTH_PX,
  getBotRailLayout,
  isBotRailHorizontal,
} from "../lib/bot-rail";
import {
  clampPositionInRail,
  isContentAreaCenterZone,
  defaultDockPositions,
} from "../lib/bot-positions";

describe("bot rail layout", () => {
  it("uses a left column on desktop widths", () => {
    const layout = getBotRailLayout(1024, 800);
    assert.equal(layout.horizontal, false);
    assert.equal(layout.w, BOT_RAIL_WIDTH_PX);
  });

  it("uses a bottom bar on narrow widths", () => {
    assert.equal(isBotRailHorizontal(390), true);
    const layout = getBotRailLayout(390, 800);
    assert.equal(layout.horizontal, true);
    assert.ok(layout.h > 0);
  });
});

describe("bot positions in rail", () => {
  it("default dock positions stay inside the rail bounds", () => {
    const defaults = defaultDockPositions();
    for (const id of Object.keys(defaults) as Array<keyof typeof defaults>) {
      const p = defaults[id];
      const clamped = clampPositionInRail(p.x, p.y, 52, 88);
      assert.equal(p.x, clamped.x);
      assert.equal(p.y, clamped.y);
    }
  });

  it("clamps oversized legacy coordinates into the rail", () => {
    const layout = getBotRailLayout(1024, 900);
    const clamped = clampPositionInRail(480, 200, 52, 88);
    assert.ok(clamped.x <= layout.w - 52);
    assert.ok(clamped.y <= layout.h - 88);
  });

  it("treats the main content center as outside the rail", () => {
    assert.equal(isContentAreaCenterZone(40, 400, 1024, 800), false);
    assert.equal(isContentAreaCenterZone(600, 400, 1024, 800), true);
  });
});