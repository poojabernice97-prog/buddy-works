import { describe, expect, test } from "bun:test";
import {
  COWORKERS,
  ONBOARDING_STARTERS,
  parseCoworkerId,
} from "../lib/coworkers/definitions.ts";
import { buildCoworkerSystemPrompt } from "../lib/coworkers/prompts.ts";

describe("coworker routing", () => {
  test("parseCoworkerId falls back to buddy", () => {
    expect(parseCoworkerId("hermes")).toBe("hermes");
    expect(parseCoworkerId("athena")).toBe("athena");
    expect(parseCoworkerId("bogus")).toBe("buddy");
  });

  test("each coworker has starters and onboarding covers all three specialists", () => {
    expect(COWORKERS.map((c) => c.id)).toEqual([
      "buddy",
      "hermes",
      "athena",
      "hercules",
    ]);
    const specialistStarters = ONBOARDING_STARTERS.filter(
      (s) => s.coworkerId && s.coworkerId !== "buddy",
    ).map((s) => s.coworkerId);
    expect(specialistStarters).toContain("athena");
    expect(specialistStarters).toContain("hermes");
    expect(specialistStarters).toContain("hercules");
  });

  test("system prompts name each persona", () => {
    expect(buildCoworkerSystemPrompt("hermes", "standard", "hi")).toContain(
      "Hermes",
    );
    expect(buildCoworkerSystemPrompt("athena", "standard", "hi")).toContain(
      "Athena",
    );
    expect(buildCoworkerSystemPrompt("hercules", "standard", "hi")).toContain(
      "Hercules",
    );
    const buddy = buildCoworkerSystemPrompt(
      "buddy",
      "tough",
      "Create a ticket for the launch",
    );
    expect(buddy).toContain("Buddy");
    expect(buddy).toContain("pushback");
  });
});
