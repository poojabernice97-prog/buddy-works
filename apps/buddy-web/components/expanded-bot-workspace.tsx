"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import { MarkdownContent } from "@/components/markdown-content";
import { BOT_READY_PROMPTS } from "@/lib/bot-ready-prompts";
import { FLOATING_BOT_IDS, type FloatingBotId } from "@/lib/floating-bot-ids";
import {
  ensureActiveThread,
  formatRelativeTime,
  lastPreview,
  startNewChatThread,
  type BotChatsState,
  type ChatMessage,
  type ChatThread,
} from "@/lib/thread-storage";
import { coworkerById } from "@buddy/lib/coworkers/definitions";
import { useEffect, useRef, useState, type ReactNode } from "react";

type PushbackLevel = "gentle" | "standard" | "tough";

type Project = { id: string; name: string; goal: string | null };
type RaidItem = { id: string; kind: string; title: string; status: string };
type Decision = { id: string; decision: string };

type Portfolio = {
  projects: Project[];
  raidByProject: Record<string, RaidItem[]>;
  decisionsByProject: Record<string, Decision[]>;
};

type MemoryTab = "projects" | "raid" | "decisions";

type Props = {
  botId: FloatingBotId;
  botChats: BotChatsState;
  setBotChats: React.Dispatch<React.SetStateAction<BotChatsState>>;
  pushback: PushbackLevel;
  onPushbackChange: (level: PushbackLevel) => void;
  portfolio: Portfolio | null;
  portfolioError: string | null;
  loading: boolean;
  status: string | null;
  onClose: () => void;
  onSwitchBot: (id: FloatingBotId) => void;
  onSend: (messages: ChatMessage[], coworkerId: FloatingBotId) => Promise<void>;
  onOpenUpload: () => void;
};

export function ExpandedBotWorkspace({
  botId,
  botChats,
  setBotChats,
  pushback,
  onPushbackChange,
  portfolio,
  portfolioError,
  loading,
  status,
  onClose,
  onSwitchBot,
  onSend,
  onOpenUpload,
}: Props) {
  const bot = coworkerById(botId);
  const [input, setInput] = useState("");
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryTab, setMemoryTab] = useState<MemoryTab>("projects");
  const feedRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const botState = botChats[botId];
  const { thread: activeThread } = ensureActiveThread(botState);
  const messages = activeThread.messages;

  useEffect(() => {
    setBotChats((prev) => {
      const current = prev[botId];
      const { state: next } = ensureActiveThread(current);
      if (
        next.activeThreadId === current.activeThreadId &&
        next.threads.length === current.threads.length
      ) {
        return prev;
      }
      return { ...prev, [botId]: next };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when workspace opens for this bot
  }, [botId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (memoryOpen) {
        setMemoryOpen(false);
        e.stopPropagation();
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [memoryOpen, onClose]);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [botId]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  function patchActiveThread(updater: (t: ChatThread) => ChatThread) {
    setBotChats((prev) => {
      const current = ensureActiveThread(prev[botId]).state;
      const tid = current.activeThreadId;
      if (!tid) return prev;
      const threads = current.threads.map((t) =>
        t.id === tid ? updater(t) : t,
      );
      return { ...prev, [botId]: { ...current, threads } };
    });
  }

  function selectThread(threadId: string) {
    setBotChats((prev) => ({
      ...prev,
      [botId]: { ...prev[botId], activeThreadId: threadId },
    }));
  }

  function startNewChat() {
    setBotChats((prev) => ({
      ...prev,
      [botId]: startNewChatThread(prev[botId]),
    }));
    setInput("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function deleteThread(threadId: string) {
    setBotChats((prev) => {
      const nextThreads = prev[botId].threads.filter((t) => t.id !== threadId);
      const nextActive =
        prev[botId].activeThreadId === threadId
          ? (nextThreads[0]?.id ?? null)
          : prev[botId].activeThreadId;
      return {
        ...prev,
        [botId]: { threads: nextThreads, activeThreadId: nextActive },
      };
    });
  }

  async function sendMessage(override?: string) {
    const text = (override ?? input).trim();
    if (!text || loading) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    patchActiveThread((t) => ({
      ...t,
      messages: next,
      title: t.title === "New chat" ? text.slice(0, 48) : t.title,
      updatedAt: Date.now(),
    }));
    setInput("");
    await onSend(next, botId);
  }

  const readyPrompts = BOT_READY_PROMPTS[botId];

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-[40] bg-black/15 bottom-[var(--bot-rail-mobile-height)] md:bottom-0 md:left-[var(--bot-rail-width)]"
        aria-label="Close workspace"
        onClick={onClose}
      />
      <section
        className="fixed inset-y-0 right-0 left-0 z-[45] flex flex-col overflow-hidden border-[var(--border-subtle)] bg-[var(--bg-page)] bottom-[var(--bot-rail-mobile-height)] md:bottom-0 md:left-[var(--bot-rail-width)] md:border-l"
        role="dialog"
        aria-label={`${bot.name} workspace`}
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-[var(--border-subtle)] bg-white/90 px-4 py-3 backdrop-blur-sm">
          <CoworkerAvatar id={botId} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-[var(--text-primary)]">
              {bot.name}
            </p>
            <p className="truncate text-[12px] text-[var(--text-secondary)]">{bot.role}</p>
          </div>
          <div className="hidden flex-wrap items-center gap-2 sm:flex">
            <ToolbarButton icon={<UploadIcon />} onClick={onOpenUpload}>
              Upload
            </ToolbarButton>
            <label className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1.5 text-[12px]">
              <span className="text-[var(--text-secondary)]">Pushback</span>
              <select
                className="rounded border-0 bg-transparent text-[12px] font-medium outline-none"
                value={pushback}
                onChange={(e) => onPushbackChange(e.target.value as PushbackLevel)}
              >
                <option value="gentle">Gentle</option>
                <option value="standard">Standard</option>
                <option value="tough">Tough</option>
              </select>
            </label>
            <ToolbarButton icon={<MemoryIcon />} onClick={() => setMemoryOpen(true)}>
              Memory
            </ToolbarButton>
          </div>
          <div className="flex items-center gap-1">
            <div className="flex sm:hidden">
              <ToolbarIconButton label="Upload" onClick={onOpenUpload}>
                <UploadIcon />
              </ToolbarIconButton>
              <ToolbarIconButton label="Memory" onClick={() => setMemoryOpen(true)}>
                <MemoryIcon />
              </ToolbarIconButton>
            </div>
            {FLOATING_BOT_IDS.filter((c) => c !== botId).map((c) => (
              <button
                key={c}
                type="button"
                title={coworkerById(c).name}
                className="hidden rounded-full border border-transparent p-0.5 hover:border-[var(--border-accent)] sm:inline-flex"
                onClick={() => onSwitchBot(c)}
              >
                <CoworkerAvatar id={c} size={28} />
              </button>
            ))}
            <button
              type="button"
              className="ml-1 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--color-primary-soft)]"
              onClick={onClose}
            >
              Collapse
            </button>
          </div>
        </header>

        <div
          ref={feedRef}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-6"
        >
          <div className="mx-auto w-full max-w-[820px]">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center py-10 text-center">
                <CoworkerAvatar id={botId} size={64} className="mb-4" />
                <h2 className="text-[22px] font-semibold tracking-tight text-ink">
                  Hi, let&apos;s get rolling!
                </h2>
                <p className="mt-2 max-w-md text-[14px] leading-relaxed text-ink-muted">
                  {bot.role}
                </p>
                <div className="mt-8 flex max-w-lg flex-wrap justify-center gap-2">
                  {readyPrompts.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      disabled={loading}
                      className="prompt-chip disabled:opacity-40"
                      onClick={() => void sendMessage(s.prompt)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={`${m.role}-${i}`}
                  className={`mb-4 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-[14px] leading-relaxed sm:max-w-[85%] ${
                      m.role === "user"
                        ? "user-bubble rounded-br-md"
                        : "assistant-bubble rounded-bl-md"
                    }`}
                  >
                    <MarkdownContent content={m.content} />
                  </div>
                </div>
              ))
            )}
            {loading ? (
              <p className="flex items-center gap-2 text-[13px] text-ink-muted">
                <span className="inline-flex gap-1" aria-hidden>
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </span>
                {bot.name} is typing…
              </p>
            ) : null}
            {status ? (
              <p className="mt-2 rounded-xl border border-[#fecdd3] bg-danger-soft px-3 py-2 text-[13px] text-[#be123c]" role="alert">
                {status}
              </p>
            ) : null}
          </div>
        </div>

        <footer className="shrink-0 border-t border-line bg-white/95 px-4 py-4 backdrop-blur-sm">
          <div className="composer mx-auto flex w-full max-w-[820px] items-end gap-2 px-3 py-2.5">
            <button
              type="button"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--color-blue-soft)]"
              aria-label="Attach file"
              onClick={onOpenUpload}
            >
              <AttachIcon />
            </button>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={1}
              placeholder={`Message ${bot.name}…`}
              className="max-h-[200px] min-h-[44px] min-w-0 flex-1 resize-none border-0 bg-transparent py-2 text-[15px] leading-snug text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
            />
            <button
              type="button"
              disabled={loading || !input.trim()}
              className="btn-icon-round"
              onClick={() => void sendMessage()}
              aria-label="Send"
            >
              <SendIcon />
            </button>
          </div>
        </footer>

        {memoryOpen ? (
          <>
            <button
              type="button"
              className="absolute inset-0 z-[50] bg-black/20"
              aria-label="Close memory drawer"
              onClick={() => setMemoryOpen(false)}
            />
            <aside
              className="absolute inset-y-0 left-0 z-[51] flex w-[min(100%,340px)] flex-col border-r border-[var(--border-subtle)] bg-white shadow-xl motion-safe:animate-[slideIn_0.22s_ease-out]"
              role="dialog"
              aria-label="Memory and chats"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <h2 className="text-[15px] font-semibold">Memory & chats</h2>
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--color-primary-soft)]"
                  aria-label="Close drawer"
                  onClick={() => setMemoryOpen(false)}
                >
                  <ChevronIcon />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Chats
                </p>
                <button
                  type="button"
                  className="btn-action btn-action--primary mb-3 w-full"
                  onClick={startNewChat}
                >
                  + New chat
                </button>
                {botState.threads.length === 0 ? (
                  <p className="text-[12px] text-[var(--text-secondary)]">No chats yet.</p>
                ) : (
                  <ul className="mb-6 space-y-1">
                    {botState.threads.map((t) => {
                      const active = t.id === botState.activeThreadId;
                      return (
                        <li key={t.id} className="group relative">
                          <button
                            type="button"
                            onClick={() => selectThread(t.id)}
                            className={`w-full rounded-xl px-3 py-2.5 text-left ${
                              active
                                ? "bg-[var(--color-primary-soft)] ring-1 ring-[var(--border-accent)]"
                                : "hover:bg-[var(--color-blue-soft)]"
                            }`}
                          >
                            <p className="truncate text-[13px] font-medium">{t.title}</p>
                            <p className="truncate text-[11px] text-[var(--text-secondary)]">
                              {lastPreview(t.messages) || formatRelativeTime(t.updatedAt)}
                            </p>
                          </button>
                          <button
                            type="button"
                            aria-label="Delete chat"
                            className="absolute right-2 top-2 hidden rounded px-1 text-[var(--text-muted)] group-hover:block"
                            onClick={() => deleteThread(t.id)}
                          >
                            ×
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Memory
                </p>
                <MemoryPanel
                  tab={memoryTab}
                  setTab={setMemoryTab}
                  portfolio={portfolio}
                  portfolioError={portfolioError}
                  onSeed={(p) => void sendMessage(p)}
                />
              </div>
            </aside>
          </>
        ) : null}
      </section>
    </>
  );
}

function ToolbarButton({
  children,
  icon,
  onClick,
}: {
  children: ReactNode;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="btn-action btn-action--secondary !py-1.5 !text-[12px]"
    >
      {icon}
      {children}
    </button>
  );
}

function ToolbarIconButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--color-primary-soft)]"
    >
      {children}
    </button>
  );
}

function MemoryPanel({
  tab,
  setTab,
  portfolio,
  portfolioError,
  onSeed,
}: {
  tab: MemoryTab;
  setTab: (t: MemoryTab) => void;
  portfolio: Portfolio | null;
  portfolioError: string | null;
  onSeed: (p: string) => void;
}) {
  const projectCount = portfolio?.projects.length ?? 0;
  const raidCount = portfolio
    ? Object.values(portfolio.raidByProject).reduce((n, x) => n + x.length, 0)
    : 0;
  const decisionCount = portfolio
    ? Object.values(portfolio.decisionsByProject).reduce((n, x) => n + x.length, 0)
    : 0;

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--color-blue-soft)]/40 p-3 text-[12px]">
      <div className="mb-2 flex gap-1">
        {(
          [
            ["projects", projectCount],
            ["raid", raidCount],
            ["decisions", decisionCount],
          ] as const
        ).map(([id, n]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 rounded-lg px-1 py-1 text-[10px] capitalize ${
              tab === id
                ? "bg-white font-medium shadow-sm"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {id} {n ? n : ""}
          </button>
        ))}
      </div>
      {portfolioError ? (
        <p className="text-[#be123c]">{portfolioError}</p>
      ) : !portfolio ? (
        <p className="text-[var(--text-secondary)]">Loading…</p>
      ) : tab === "projects" ? (
        <ul className="space-y-1">
          {portfolio.projects.length === 0 ? (
            <button
              type="button"
              className="text-left text-[var(--color-primary)] underline"
              onClick={() =>
                onSeed(
                  "Help me add my first project to the portfolio: ask for name, goal, and a sensible hybrid approach.",
                )
              }
            >
              + Add project in chat
            </button>
          ) : (
            portfolio.projects.slice(0, 8).map((p) => (
              <li key={p.id} className="truncate text-[var(--text-primary)]">
                {p.name}
              </li>
            ))
          )}
        </ul>
      ) : tab === "raid" ? (
        <ul className="space-y-1">
          {Object.values(portfolio.raidByProject)
            .flat()
            .slice(0, 8)
            .map((r) => (
              <li key={r.id} className="truncate text-[var(--text-primary)]">
                {r.kind}: {r.title}
              </li>
            ))}
        </ul>
      ) : (
        <ul className="space-y-1">
          {Object.values(portfolio.decisionsByProject)
            .flat()
            .slice(0, 8)
            .map((d) => (
              <li key={d.id} className="truncate text-[var(--text-primary)]">
                {d.decision}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

function UploadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M12 16V4M7 9l5-5 5 5" />
      <path d="M4 20h16" />
    </svg>
  );
}

function MemoryIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 6h16v12H4z" />
      <path d="M8 10h8M8 14h5" />
    </svg>
  );
}

function AttachIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M12 11v10M8 15l4 4 4-4M12 3v6" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}