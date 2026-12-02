import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FLOATING_BOT_IDS } from "../lib/floating-bot-ids";

describe("floating bot list", () => {
  it("contains only hermes, athena, and hercules (no buddy)", () => {
    assert.deepEqual([...FLOATING_BOT_IDS], ["hermes", "athena", "hercules"]);
    assert.equal(FLOATING_BOT_IDS.includes("buddy" as (typeof FLOATING_BOT_IDS)[number]), false);
  });
});