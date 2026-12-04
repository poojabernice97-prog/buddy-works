export type ItemActionState = "drafted" | "done";

const STORAGE_KEY = "buddy_action_items_v1";

type Stored = Record<string, ItemActionState>;

function load(): Stored {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Stored;
  } catch {
    return {};
  }
}

function save(data: Stored) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function getItemActionState(itemId: string): ItemActionState | null {
  return load()[itemId] ?? null;
}

export function markItemDrafted(itemId: string) {
  const next = load();
  if (next[itemId] !== "done") {
    next[itemId] = "drafted";
    save(next);
  }
}

export function markItemDone(itemId: string) {
  const next = load();
  next[itemId] = "done";
  save(next);
}