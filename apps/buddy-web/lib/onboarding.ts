export const ONBOARDING_STORAGE_KEY = "buddy-web-onboarding-v1";

/** Supabase auth user_metadata field, so completion follows the user across devices. */
export const ONBOARDING_METADATA_KEY = "buddy_onboarding_completed_at";

export const ONBOARDING_STEP_IDS = [
  "welcome",
  "sub-agents",
  "drafts",
  "pushback",
  "ready",
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEP_IDS)[number];

export const ONBOARDING_STEP_COUNT = ONBOARDING_STEP_IDS.length;

export type OnboardingRecord = {
  completedAt: string;
  skipped: boolean;
};

export function onboardingStorageKey(userId?: string | null): string {
  return userId ? `${ONBOARDING_STORAGE_KEY}:${userId}` : ONBOARDING_STORAGE_KEY;
}

export function parseOnboardingRecord(raw: string | null): OnboardingRecord | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const rec = parsed as Record<string, unknown>;
    if (typeof rec.completedAt !== "string" || rec.completedAt.length === 0) return null;
    return { completedAt: rec.completedAt, skipped: rec.skipped === true };
  } catch {
    return null;
  }
}

export function createOnboardingRecord(
  skipped: boolean,
  now: Date = new Date(),
): OnboardingRecord {
  return { completedAt: now.toISOString(), skipped };
}

/** True once either this browser or the user's Supabase profile has a completion record. */
export function isOnboardingComplete(input: {
  stored: OnboardingRecord | null;
  metadataValue?: unknown;
}): boolean {
  if (input.stored) return true;
  return typeof input.metadataValue === "string" && input.metadataValue.length > 0;
}

export function clampStepIndex(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(ONBOARDING_STEP_COUNT - 1, Math.max(0, Math.trunc(index)));
}

export function nextStepIndex(index: number): number {
  return clampStepIndex(index + 1);
}

export function prevStepIndex(index: number): number {
  return clampStepIndex(index - 1);
}

export function isLastStep(index: number): boolean {
  return clampStepIndex(index) === ONBOARDING_STEP_COUNT - 1;
}

export function stepProgress(index: number): number {
  return (clampStepIndex(index) + 1) / ONBOARDING_STEP_COUNT;
}

export function loadOnboardingRecord(userId?: string | null): OnboardingRecord | null {
  if (typeof window === "undefined") return null;
  try {
    return parseOnboardingRecord(localStorage.getItem(onboardingStorageKey(userId)));
  } catch {
    return null;
  }
}

export function saveOnboardingRecord(
  record: OnboardingRecord,
  userId?: string | null,
): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(onboardingStorageKey(userId), JSON.stringify(record));
  } catch {
    // Blocked storage: the Supabase metadata copy still prevents repeats.
  }
}
