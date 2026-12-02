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
  onRunCheckIn: () => Promise<void>;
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
  onRunCheckIn,
  onOpenUpload,
}: Props) {
  const bot = coworkerById(botId);
  const [input, setInput] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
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
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [botId]);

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
    setMobileNav(false);
  }

  function startNewChat() {
    setBotChats((prev) => ({
      ...prev,
      [botId]: startNewChatThread(prev[botId]),
    }));
    setInput("");
    setMobileNav(false);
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

  const raidCount = portfolio
    ? Object.values(portfolio.raidByProject).reduce((n, x) => n + x.length, 0)
    : 0;

  const sidebar = (
    <aside
      className={`flex h-full w-[260px] shrink-0 flex-col border-r border-[#E5E7EB] bg-[#F9FAFB] ${
        mobileNav ? "absolute inset-y-0 left-0 z-10 shadow-xl" : "hidden md:flex"
      }`}
    >
      <header className="border-b border-[#E5E7EB] px-4 py-4">
        <div className="flex items-center gap-3">
          <CoworkerAvatar id={botId} size={40} />
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-[#111827]">{bot.name}</p>
            <p className="truncate text-[12px] text-[#6B7280]">{bot.title}</p>
          </div>
        </div>
        <button
          type="button"
          className="mt-3 w-full rounded-lg bg-[#18181B] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#27272A]"
          onClick={startNewChat}
        >
          + New chat
        </button>
      </header>

      <Panel className="flex-1 overflow-y-auto px-2 py-3">
        <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
          Previous chats
        </p>
        {botState.threads.length === 0 ? (
          <p className="px-2 text-[12px] text-[#6B7280]">No chats yet.</p>
        ) : (
          <ul className="space-y-0.5">
            {botState.threads.map((t) => {
              const active = t.id === botState.activeThreadId;
              return (
                <li key={t.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => selectThread(t.id)}
                    className={`w-full rounded-lg px-2.5 py-2 text-left ${
                      active ? "bg-white shadow-sm" : "hover:bg-white/70"
                    }`}
                  >
                    <p className="truncate text-[13px] font-medium text-[#111827]">
                      {t.title}
                    </p>
                    <p className="truncate text-[11px] text-[#6B7280]">
                      {lastPreview(t.messages) || formatRelativeTime(t.updatedAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete chat"
                    className="absolute right-1 top-1 hidden rounded px-1.5 text-[#9CA3AF] hover:bg-[#F3F4F6] group-hover:block"
                    onClick={() => deleteThread(t.id)}
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <footer className="border-t border-[#E5E7EB] px-3 py-3">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
          Settings & tools
        </p>
        <label className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[12px]">
          <span className="text-[#111827]">Pushback</span>
          <select
            className="rounded border border-[#E5E7EB] bg-[#FAFAFA] px-1.5 py-0.5 text-[12px]"
            value={pushback}
            onChange={(e) => onPushbackChange(e.target.value as PushbackLevel)}
          >
            <option value="gentle">Gentle</option>
            <option value="standard">Standard</option>
            <option value="tough">Tough</option>
          </select>
        </label>
        <p className="mb-2 text-[11px] text-[#6B7280]">Hours: weekdays · PT (9–5)</p>
        {botId === "hermes" ? (
          <button
            type="button"
            disabled={loading}
            className="mb-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[12px] font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
            onClick={() => void onRunCheckIn()}
          >
            Run morning check-in
          </button>
        ) : null}
        <button
          type="button"
          className="mb-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[12px] font-medium text-[#111827] hover:bg-[#F3F4F6]"
          onClick={onOpenUpload}
        >
          Upload file / transcript
        </button>
        <button
          type="button"
          className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-left text-[12px] font-medium text-[#111827] hover:bg-[#F3F4F6]"
          onClick={() => setMemoryOpen((v) => !v)}
        >
          Memory {raidCount > 0 ? `· ${raidCount} RAID` : ""}
        </button>
        {memoryOpen ? (
          <MemoryPanel
            tab={memoryTab}
            setTab={setMemoryTab}
            portfolio={portfolio}
            portfolioError={portfolioError}
            onSeed={(p) => void sendMessage(p)}
          />
        ) : null}
      </footer>
    </aside>
  );

  const readyPrompts = BOT_READY_PROMPTS[botId];

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-[40] bg-black/20 md:left-[124px]"
        aria-label="Close workspace"
        onClick={onClose}
      />
      <Panel
        className="fixed bottom-5 left-2 right-2 top-[72px] z-[45] mx-auto flex max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl md:left-[124px] md:right-5"
        role="dialog"
        aria-label={`${bot.name} workspace`}
      >
        {mobileNav ? (
          <button
            type="button"
            className="absolute inset-0 z-[5] bg-black/20 md:hidden"
            aria-label="Close menu"
            onClick={() => setMobileNav(false)}
          />
        ) : null}
        {sidebar}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#E5E7EB] px-4">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                className="rounded-lg p-1.5 text-[#111827] hover:bg-[#F3F4F6] md:hidden"
                onClick={() => setMobileNav(true)}
                aria-label="Open chats"
              >
                <MenuIcon />
              </button>
              <p className="truncate text-[15px] font-semibold text-[#111827]">
                {activeThread.title}
              </p>
            </div>
            <span className="flex items-center gap-1">
              {FLOATING_BOT_IDS.filter((c) => c !== botId).map((c) => (
                <button
                  key={c}
                  type="button"
                  title={coworkerById(c).name}
                  className="hidden rounded-full border border-transparent p-0.5 hover:border-[#E5E7EB] sm:inline-flex"
                  onClick={() => onSwitchBot(c)}
                >
                  <CoworkerAvatar id={c} size={28} />
                </button>
              ))}
              <button
                type="button"
                className="ml-2 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-[13px] text-[#111827] hover:bg-[#F3F4F6]"
                onClick={onClose}
              >
                Collapse
              </button>
            </span>
          </header>

          <Panel
            ref={feedRef}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
          >
            {messages.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <CoworkerAvatar id={botId} size={64} className="mb-3" />
                <h2 className="text-[18px] font-semibold text-[#111827]">
                  Hi, let&apos;s get rolling!
                </h2>
                <p className="mt-2 max-w-md text-[14px] text-[#6B7280]">{bot.role}</p>
                <Panel className="mt-6 flex max-w-lg flex-wrap justify-center gap-2">
                  {readyPrompts.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      disabled={loading}
                      className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-40"
                      onClick={() => void sendMessage(s.prompt)}
                    >
                      {s.label}
                    </button>
                  ))}
                </Panel>
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={`${m.role}-${i}`}
                  className={`mb-3 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                      m.role === "user"
                        ? "rounded-br-md bg-[#18181B] text-white"
                        : "rounded-bl-md border border-[#E5E7EB] bg-[#FAFAFA] text-[#111827]"
                    }`}
                  >
                    <MarkdownContent content={m.content} />
                  </div>
                </div>
              ))
            )}
            {loading ? (
              <p className="text-[13px] text-[#6B7280]">{bot.name} is typing…</p>
            ) : null}
            {status ? (
              <p className="mt-2 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#B91C1C]">
                {status}
              </p>
            ) : null}
          </Panel>

          <Panel className="shrink-0 border-t border-[#E5E7EB] p-4">
            <div className="flex items-end gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-3 py-2 shadow-sm">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={2}
                placeholder={`Message ${bot.name}`}
                className="max-h-32 min-w-0 flex-1 resize-none border-0 bg-transparent text-[14px] text-[#111827] outline-none placeholder:text-[#9CA3AF]"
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
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-white disabled:opacity-35"
                onClick={() => void sendMessage()}
                aria-label="Send"
              >
                <SendIcon />
              </button>
            </div>
          </Panel>
        </div>
      </Panel>
    </>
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
    <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-[#E5E7EB] bg-white p-2 text-[12px]">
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
            className={`flex-1 rounded px-1 py-0.5 text-[10px] capitalize ${
              tab === id ? "bg-[#F3F4F6] font-medium" : "text-[#6B7280]"
            }`}
          >
            {id} {n ? n : ""}
          </button>
        ))}
      </div>
      {portfolioError ? (
        <p className="text-[#B91C1C]">{portfolioError}</p>
      ) : !portfolio ? (
        <p className="text-[#6B7280]">Loading…</p>
      ) : tab === "projects" ? (
        <ul className="space-y-1">
          {portfolio.projects.length === 0 ? (
            <button
              type="button"
              className="text-left text-[#111827] underline"
              onClick={() =>
                onSeed(
                  "Help me add my first project to the portfolio: ask for name, goal, and a sensible hybrid approach.",
                )
              }
            >
              + Add project in chat
            </button>
          ) : (
            portfolio.projects.slice(0, 5).map((p) => (
              <li key={p.id} className="truncate text-[#111827]">
                {p.name}
              </li>
            ))
          )}
        </ul>
      ) : tab === "raid" ? (
        <ul className="space-y-1">
          {Object.values(portfolio.raidByProject)
            .flat()
            .slice(0, 5)
            .map((r) => (
              <li key={r.id} className="truncate text-[#111827]">
                {r.kind}: {r.title}
              </li>
            ))}
        </ul>
      ) : (
        <ul className="space-y-1">
          {Object.values(portfolio.decisionsByProject)
            .flat()
            .slice(0, 5)
            .map((d) => (
              <li key={d.id} className="truncate text-[#111827]">
                {d.decision}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

function Panel({
  children,
  className,
  ref,
  role,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  ref?: React.Ref<HTMLDivElement>;
  role?: string;
  "aria-label"?: string;
}) {
  return (
    <div ref={ref} className={className} role={role} aria-label={ariaLabel}>
      {children}
    </div>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}