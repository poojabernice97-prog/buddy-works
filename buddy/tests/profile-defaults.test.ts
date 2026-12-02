import { describe, expect, test } from "bun:test";
import { DEFAULT_WORKING_HOURS } from "../lib/profile/defaults.ts";

describe("profile defaults", () => {
  test("regression: working_hours is never null (Postgres 23502)", () => {
    expect(DEFAULT_WORKING_HOURS).not.toBeNull();
    expect(DEFAULT_WORKING_HOURS).not.toEqual({});
  });

  test("working_hours is non-null with timezone and weekday schedule", () => {
    expect(DEFAULT_WORKING_HOURS).not.toBeNull();
    expect(DEFAULT_WORKING_HOURS.timezone).toBe("America/Los_Angeles");
    const schedule = DEFAULT_WORKING_HOURS.schedule as Record<
      string,
      { start: string; end: string } | null
    >;
    expect(schedule.monday).toEqual({ start: "09:00", end: "17:00" });
    expect(schedule.saturday).toBeNull();
  });
});
