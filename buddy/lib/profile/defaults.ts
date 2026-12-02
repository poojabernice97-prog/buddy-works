/** Default Mon–Fri 9:00–17:00 in America/Los_Angeles — satisfies `working_hours` NOT NULL. */
export const DEFAULT_WORKING_HOURS: Record<string, unknown> = {
  timezone: "America/Los_Angeles",
  schedule: {
    monday: { start: "09:00", end: "17:00" },
    tuesday: { start: "09:00", end: "17:00" },
    wednesday: { start: "09:00", end: "17:00" },
    thursday: { start: "09:00", end: "17:00" },
    friday: { start: "09:00", end: "17:00" },
    saturday: null,
    sunday: null,
  },
};
