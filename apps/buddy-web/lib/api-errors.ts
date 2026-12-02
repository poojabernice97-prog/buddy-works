type PostgrestLike = { code?: string; message?: string; details?: string };

function asPostgrest(error: unknown): PostgrestLike | null {
  if (typeof error !== "object" || error === null) return null;
  const e = error as PostgrestLike;
  if (typeof e.message === "string") return e;
  return null;
}

/** Turn database / server errors into short messages for the UI. */
export function apiErrorMessage(error: unknown): string {
  const pg = asPostgrest(error);
  const raw =
    pg?.message ??
    (error instanceof Error ? error.message : String(error));

  if (
    pg?.code === "23502" ||
    raw.includes("23502") ||
    raw.includes("violates not-null constraint")
  ) {
    return "We could not save your profile because a required field was missing. Please refresh and try again.";
  }
  if (pg?.code === "23514" || raw.includes("violates check constraint")) {
    return "That value is not allowed for this field. Check your input and try again.";
  }
  if (raw.includes("OPENAI_API_KEY")) {
    return "Chat is not configured on the server (missing OPENAI_API_KEY).";
  }
  if (raw.includes("SUPABASE")) {
    return "Portfolio storage is not configured. Check Supabase environment variables.";
  }

  return raw.length > 280 ? `${raw.slice(0, 277)}…` : raw;
}