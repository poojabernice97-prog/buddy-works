import type { CoworkerId } from "@buddy/lib/coworkers/definitions";

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const LEGACY_THREADS_KEY = "buddy-web-threads-v1";
const UNREAD_KEY = "buddy-web-unread-v1";
const BOT_CHATS_KEY = "buddy-web-bot-chats-v2";
const MAIN_CANVAS_KEY = "buddy-web-main-canvas-v1";
const BUDDY_HOME_KEY = "buddy-web-buddy-home-v1";

export type BuddyHomeView = "analytics" | "chat";

export type BuddyHomeState = {
  view: BuddyHomeView;
};

export type ChatThread = {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
};

export type BotChatState = {
  threads: ChatThread[];
  activeThreadId: string | null;
};

export type BotChatsState = Record<CoworkerId, BotChatState>;

export type MainCanvasState = {
  coworkerId: CoworkerId;
  messages: ChatMessage[];
};

export type UnreadState = Record<CoworkerId, boolean>;

const EMPTY_MAIN: MainCanvasState = { coworkerId: "buddy", messages: [] };

const IDS: CoworkerId[] = ["buddy", "hermes", "athena", "hercules"];

function emptyBotState(): BotChatState {
  return { threads: [], activeThreadId: null };
}

function emptyBotChats(): BotChatsState {
  return {
    buddy: emptyBotState(),
    hermes: emptyBotState(),
    athena: emptyBotState(),
    hercules: emptyBotState(),
  };
}

function emptyUnread(): UnreadState {
  return { buddy: false, hermes: false, athena: false, hercules: false };
}

function threadTitleFromMessages(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "New chat";
  const text = firstUser.content.replace(/\s+/g, " ").trim();
  return text.length > 48 ? `${text.slice(0, 48)}…` : text;
}

function newThreadId(): string {
  return `t_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function migrateLegacyThreads(): BotChatsState {
  const result = emptyBotChats();
  if (typeof window === "undefined") return result;
  try {
    const raw = localStorage.getItem(LEGACY_THREADS_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw) as Partial<
      Record<CoworkerId, ChatMessage[]>
    >;
    for (const id of IDS) {
      const messages = parsed[id] ?? [];
      if (messages.length === 0) continue;
      const threadId = newThreadId();
      result[id] = {
        activeThreadId: threadId,
        threads: [
          {
            id: threadId,
            title: threadTitleFromMessages(messages),
            messages,
            updatedAt: Date.now(),
          },
        ],
      };
    }
    localStorage.removeItem(LEGACY_THREADS_KEY);
  } catch {
    // ignore
  }
  return result;
}

export function loadBotChats(): BotChatsState {
  if (typeof window === "undefined") return emptyBotChats();
  try {
    const raw = localStorage.getItem(BOT_CHATS_KEY);
    if (!raw) {
      const migrated = migrateLegacyThreads();
      saveBotChats(migrated);
      return migrated;
    }
    const parsed = JSON.parse(raw) as Partial<BotChatsState>;
    const base = emptyBotChats();
    for (const id of IDS) {
      const entry = parsed[id];
      if (entry?.threads?.length) {
        base[id] = {
          threads: entry.threads,
          activeThreadId: entry.activeThreadId ?? entry.threads[0]?.id ?? null,
        };
      }
    }
    return base;
  } catch {
    return emptyBotChats();
  }
}

export function saveBotChats(state: BotChatsState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(BOT_CHATS_KEY, JSON.stringify(state));
}

export function loadMainCanvas(): MainCanvasState {
  if (typeof window === "undefined") return { ...EMPTY_MAIN };
  try {
    const raw = localStorage.getItem(MAIN_CANVAS_KEY);
    if (!raw) return { ...EMPTY_MAIN };
    const parsed = JSON.parse(raw) as Partial<MainCanvasState>;
    return {
      coworkerId:
        parsed.coworkerId === "hermes" ||
        parsed.coworkerId === "athena" ||
        parsed.coworkerId === "hercules" ||
        parsed.coworkerId === "buddy"
          ? parsed.coworkerId
          : "buddy",
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return { ...EMPTY_MAIN };
  }
}

export function saveMainCanvas(state: MainCanvasState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(MAIN_CANVAS_KEY, JSON.stringify(state));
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

export function createThread(): ChatThread {
  const now = Date.now();
  return {
    id: newThreadId(),
    title: "New chat",
    messages: [],
    updatedAt: now,
  };
}

export function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

export function startNewChatThread(state: BotChatState): BotChatState {
  const thread = createThread();
  return {
    threads: [thread, ...state.threads],
    activeThreadId: thread.id,
  };
}

export function loadBuddyHome(): BuddyHomeState {
  if (typeof window === "undefined") return { view: "analytics" };
  try {
    const raw = localStorage.getItem(BUDDY_HOME_KEY);
    if (!raw) return { view: "analytics" };
    const parsed = JSON.parse(raw) as Partial<BuddyHomeState>;
    return parsed.view === "chat" ? { view: "chat" } : { view: "analytics" };
  } catch {
    return { view: "analytics" };
  }
}

export function saveBuddyHome(state: BuddyHomeState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(BUDDY_HOME_KEY, JSON.stringify(state));
}

/** Move legacy main-canvas messages into Buddy thread storage once. */
export function migrateMainCanvasMessagesToBuddy(
  chats: BotChatsState,
  main: MainCanvasState,
): { chats: BotChatsState; main: MainCanvasState } {
  if (main.messages.length === 0) {
    return { chats, main: { ...main, coworkerId: "buddy", messages: [] } };
  }
  const buddy = chats.buddy;
  const hasBuddyMessages = buddy.threads.some((t) => t.messages.length > 0);
  if (hasBuddyMessages) {
    return { chats, main: { coworkerId: "buddy", messages: [] } };
  }
  const thread = createThread();
  thread.messages = main.messages;
  thread.title = threadTitleFromMessages(main.messages);
  thread.updatedAt = Date.now();
  const nextChats: BotChatsState = {
    ...chats,
    buddy: {
      threads: [thread, ...buddy.threads],
      activeThreadId: thread.id,
    },
  };
  return {
    chats: nextChats,
    main: { coworkerId: "buddy", messages: [] },
  };
}

export function ensureActiveThread(
  state: BotChatState,
): { state: BotChatState; thread: ChatThread } {
  if (state.activeThreadId) {
    const found = state.threads.find((t) => t.id === state.activeThreadId);
    if (found) return { state, thread: found };
  }
  if (state.threads.length > 0) {
    const thread = state.threads[0];
    return {
      state: { ...state, activeThreadId: thread.id },
      thread,
    };
  }
  const thread = createThread();
  const next: BotChatState = {
    threads: [thread],
    activeThreadId: thread.id,
  };
  return { state: next, thread };
}

/** @deprecated Use loadBotChats / loadMainCanvas */
export type ThreadsState = Record<CoworkerId, ChatMessage[]>;

export function loadThreads(): ThreadsState {
  const chats = loadBotChats();
  const out: ThreadsState = { buddy: [], hermes: [], athena: [], hercules: [] };
  for (const id of IDS) {
    const active = chats[id].threads.find(
      (t) => t.id === chats[id].activeThreadId,
    );
    out[id] = active?.messages ?? chats[id].threads[0]?.messages ?? [];
  }
  return out;
}

export function saveThreads(): void {
  // Legacy no-op; expanded workspace uses saveBotChats.
}