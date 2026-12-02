import type { CoworkerId } from "@buddy/lib/coworkers/definitions";

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const THREADS_KEY = "buddy-web-threads-v1";
const UNREAD_KEY = "buddy-web-unread-v1";

export type ThreadsState = Record<CoworkerId, ChatMessage[]>;
export type UnreadState = Record<CoworkerId, boolean>;

const EMPTY_THREADS: ThreadsState = {
  buddy: [],
  hermes: [],
  athena: [],
  hercules: [],
};

function emptyUnread(): UnreadState {
  return { buddy: false, hermes: false, athena: false, hercules: false };
}

export function loadThreads(): ThreadsState {
  if (typeof window === "undefined") return { ...EMPTY_THREADS };
  try {
    const raw = localStorage.getItem(THREADS_KEY);
    if (!raw) return { ...EMPTY_THREADS };
    const parsed = JSON.parse(raw) as Partial<ThreadsState>;
    return {
      buddy: parsed.buddy ?? [],
      hermes: parsed.hermes ?? [],
      athena: parsed.athena ?? [],
      hercules: parsed.hercules ?? [],
    };
  } catch {
    return { ...EMPTY_THREADS };
  }
}

export function saveThreads(threads: ThreadsState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(THREADS_KEY, JSON.stringify(threads));
}

export function loadUnread(): UnreadState {
  if (typeof window === "undefined") return emptyUnread();
  try {
    const raw = localStorage.getItem(UNREAD_KEY);
    if (!raw) return emptyUnread();
    const parsed = JSON.parse(raw) as Partial<UnreadState>;
    return {
      buddy: !!parsed.buddy,
      hermes: !!parsed.hermes,
      athena: !!parsed.athena,
      hercules: !!parsed.hercules,
    };
  } catch {
    return emptyUnread();
  }
}

export function saveUnread(unread: UnreadState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(UNREAD_KEY, JSON.stringify(unread));
}

export function lastPreview(messages: ChatMessage[]): string {
  if (messages.length === 0) return "";
  const last = messages[messages.length - 1];
  const prefix = last.role === "user" ? "You: " : "";
  const text = last.content.replace(/\s+/g, " ").trim();
  return prefix + (text.length > 72 ? `${text.slice(0, 72)}…` : text);
}