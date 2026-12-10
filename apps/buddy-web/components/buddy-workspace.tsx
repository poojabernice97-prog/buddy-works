"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import { ExpandedBotWorkspace } from "@/components/expanded-bot-workspace";
import {
  FloatingBots,
  WorkspaceDropTarget,
} from "@/components/floating-bots";
import { MarkdownContent } from "@/components/markdown-content";
import { OnboardingFlow } from "@/components/onboarding-flow";
import { ProgramAnalyticsDashboard } from "@/components/program-analytics-dashboard";
import { CONTENT_RAIL_OFFSET_CLASS } from "@/lib/bot-rail";
import {
  createOnboardingRecord,
  isOnboardingComplete,
  loadOnboardingRecord,
  ONBOARDING_METADATA_KEY,
  saveOnboardingRecord,
} from "@/lib/onboarding";
import { isFloatingBotId, type FloatingBotId } from "@/lib/floating-bot-ids";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  ensureActiveThread,
  formatRelativeTime,
  lastPreview,
  loadBotChats,
  loadBuddyHome,
  loadMainCanvas,
  migrateMainCanvasMessagesToBuddy,
  saveBotChats,
  saveBuddyHome,
  saveMainCanvas,
  startNewChatThread,
  type BotChatsState,
  type BuddyHomeView,
  type ChatMessage,
  type MainCanvasState,
} from "@/lib/thread-storage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type PushbackLevel = "gentle" | "standard" | "tough";

type Project = { id: string; name: string; goal: string | null };
type RaidItem = { id: string; kind: string; title: string; status: string };
type Decision = { id: string; decision: string };

type Portfolio = {
  projects: Project[];
  raidByProject: Record<string, RaidItem[]>;
  decisionsByProject: Record<string, Decision[]>;
};

function initBotChats(): BotChatsState {
  const main = loadMainCanvas();
  let chats = loadBotChats();
  const migrated = migrateMainCanvasMessagesToBuddy(chats, main);
  chats = migrated.chats;
  if (migrated.main.messages.length !== main.messages.length) {
    saveMainCanvas(migrated.main);
    saveBotChats(chats);
  }
  return chats;
}

function initBuddyView(): BuddyHomeView {
  const home = loadBuddyHome();
  return home.view === "chat" ? "chat" : "analytics";
}

export function BuddyWorkspace() {
  const [botChats, setBotChats] = useState<BotChatsState>(() => initBotChats());
  const [buddyView, setBuddyView] = useState<BuddyHomeView>(() => initBuddyView());
  const [expandedBot, setExpandedBot] = useState<FloatingBotId | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [input, setInput] = useState("");
  const [pushback, setPushback] = useState<PushbackLevel>("standard");
  const [loading, setLoading] = useState(false);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadLabel, setUploadLabel] = useState("transcript");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [dragTargetActive, setDragTargetActive] = useState(false);
  const [draggingBotName, setDraggingBotName] = useState<string | null>(null);
  const [userLabel, setUserLabel] = useState("Signed in");
  const [userId, setUserId] = useState<string | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const buddyState = botChats.buddy;
  const activeBuddyThread = useMemo(() => {
    if (!buddyState.activeThreadId) return null;
    return buddyState.threads.find((t) => t.id === buddyState.activeThreadId) ?? null;
  }, [buddyState.activeThreadId, buddyState.threads]);
  const buddyMessages = useMemo(
    () => (buddyView === "chat" ? (activeBuddyThread?.messages ?? []) : []),
    [buddyView, activeBuddyThread?.messages],
  );
  const composerEnabled = buddyView === "chat";

  useEffect(() => {
    saveMainCanvas({ coworkerId: "buddy", messages: [] } satisfies MainCanvasState);
  }, []);

  useEffect(() => {
    saveBotChats(botChats);
  }, [botChats]);

  useEffect(() => {
    saveBuddyHome({ view: buddyView });
  }, [buddyView]);

  useEffect(() => {
    if (buddyView === "chat") {
      feedRef.current?.scrollTo({
        top: feedRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [buddyMessages, loading, buddyView]);

  const loadPortfolio = useCallback(async () => {
    setPortfolioError(null);
    try {
      const res = await fetch("/api/portfolio");
      const data = (await res.json()) as Portfolio & {
        error?: string;
        profile?: { pushback_level?: PushbackLevel };
      };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      setPortfolio({
        projects: data.projects,
        raidByProject: data.raidByProject,
        decisionsByProject: data.decisionsByProject,
      });
      if (data.profile?.pushback_level) {
        setPushback(data.profile.pushback_level);
      }
    } catch (e) {
      setPortfolioError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void loadPortfolio();
    let supabase;
    try {
      supabase = createSupabaseBrowserClient();
    } catch {
      return;
    }
    void supabase.auth
      .getUser()
      .then(({ data }) => {
        const u = data.user;
        if (!u) return;
        setUserId(u.id);
        if (u.email) setUserLabel(u.email);
        else if (u.user_metadata?.full_name) {
          setUserLabel(String(u.user_metadata.full_name));
        }
        const done = isOnboardingComplete({
          stored: loadOnboardingRecord(u.id),
          metadataValue: u.user_metadata?.[ONBOARDING_METADATA_KEY],
        });
        if (!done) setOnboardingOpen(true);
      })
      .catch(() => {
        // Session lookup failed; the workspace still renders on sample data.
      });
  }, [loadPortfolio]);

  const finishOnboarding = useCallback((skipped: boolean) => {
    const record = createOnboardingRecord(skipped);
    saveOnboardingRecord(record, userId);
    setOnboardingOpen(false);
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth
        .updateUser({ data: { [ONBOARDING_METADATA_KEY]: record.completedAt } })
        .catch(() => {
          // localStorage already keeps the tour from repeating on this browser.
        });
    } catch {
      // No browser client configured; the local record still suppresses a repeat.
    }
  }, [userId]);

  const chatApi = useCallback(
    async (
      messages: ChatMessage[],
      coworkerId: "buddy" | FloatingBotId,
    ): Promise<ChatMessage | undefined> => {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages,
          pushbackLevel: pushback,
          coworkerId,
        }),
      });
      const data = (await res.json()) as {
        message?: ChatMessage;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      return data.message;
    },
    [pushback],
  );

  const patchBuddyThread = useCallback(
    (updater: (messages: ChatMessage[]) => ChatMessage[]) => {
      setBotChats((prev) => {
        const state = prev.buddy;
        const tid = state.activeThreadId;
        if (!tid) return prev;
        const nextMessages = updater(
          state.threads.find((t) => t.id === tid)?.messages ?? [],
        );
        const updated = state.threads.map((t) =>
          t.id === tid
            ? {
                ...t,
                messages: nextMessages,
                title:
                  t.title === "New chat" && nextMessages.length > 0
                    ? (nextMessages.find((m) => m.role === "user")?.content.slice(0, 48) ??
                      t.title)
                    : t.title,
                updatedAt: Date.now(),
              }
            : t,
        );
        return { ...prev, buddy: { ...state, threads: updated } };
      });
    },
    [],
  );

  const sendBuddyMessage = useCallback(
    async (overrideText?: string) => {
      const text = (overrideText ?? input).trim();
      if (!text || loading || !composerEnabled) return;
      const next: ChatMessage[] = [...buddyMessages, { role: "user", content: text }];
      patchBuddyThread(() => next);
      setInput("");
      setLoading(true);
      setStatus(null);
      try {
        const reply = await chatApi(next, "buddy");
        if (reply) {
          patchBuddyThread(() => [...next, reply]);
        }
        await loadPortfolio();
      } catch (e) {
        setStatus(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [
      buddyMessages,
      chatApi,
      composerEnabled,
      input,
      loadPortfolio,
      loading,
      patchBuddyThread,
    ],
  );

  const sendExpandedMessage = useCallback(
    async (messages: ChatMessage[], coworkerId: FloatingBotId) => {
      setLoading(true);
      setStatus(null);
      try {
        const reply = await chatApi(messages, coworkerId);
        if (reply) {
          setBotChats((prev) => {
            const { state, thread } = ensureActiveThread(prev[coworkerId]);
            const updated = state.threads.map((t) =>
              t.id === thread.id
                ? {
                    ...t,
                    messages: [...messages, reply],
                    updatedAt: Date.now(),
                  }
                : t,
            );
            return { ...prev, [coworkerId]: { ...state, threads: updated } };
          });
        }
        await loadPortfolio();
      } catch (e) {
        setStatus(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [chatApi, loadPortfolio],
  );

  function focusComposer() {
    requestAnimationFrame(() => composerRef.current?.focus());
  }

  function startBuddyNewChat() {
    setBotChats((prev) => ({
      ...prev,
      buddy: startNewChatThread(prev.buddy),
    }));
    setBuddyView("chat");
    setInput("");
    setStatus(null);
    setHistoryOpen(false);
    focusComposer();
  }

  function backToAnalytics() {
    setBuddyView("analytics");
    setHistoryOpen(false);
    setInput("");
    setStatus(null);
  }

  function goHome() {
    backToAnalytics();
    setExpandedBot(null);
  }

  function openBuddyThread(threadId: string) {
    setBotChats((prev) => ({
      ...prev,
      buddy: { ...prev.buddy, activeThreadId: threadId },
    }));
    setBuddyView("chat");
    setHistoryOpen(false);
    focusComposer();
  }

  async function submitUpload() {
    if (!uploadFile) return;
    setLoading(true);
    setStatus(null);
    const form = new FormData();
    form.set("file", uploadFile);
    form.set("label", uploadLabel);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      setUploadOpen(false);
      setUploadFile(null);
      const note = `Uploaded **${uploadFile.name}** (${formatBytes(uploadFile.size)}).`;
      if (expandedBot) {
        setBotChats((prev) => {
          const { state, thread } = ensureActiveThread(prev[expandedBot]);
          const updated = state.threads.map((t) =>
            t.id === thread.id
              ? {
                  ...t,
                  messages: [...t.messages, { role: "user", content: note }],
                  updatedAt: Date.now(),
                }
              : t,
          );
          return { ...prev, [expandedBot]: { ...state, threads: updated } };
        });
      } else if (buddyView === "chat") {
        patchBuddyThread((msgs) => [...msgs, { role: "user", content: note }]);
      }
      await loadPortfolio();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  async function onPushbackChange(level: PushbackLevel) {
    setPushback(level);
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pushback_level: level }),
    });
  }

  function onExpandBot(id: FloatingBotId) {
    setExpandedBot(id);
  }

  function openBotWithPrompt(id: FloatingBotId, prompt: string) {
    setExpandedBot(id);
    const userMessage: ChatMessage = { role: "user", content: prompt };
    setBotChats((prev) => {
      const next = startNewChatThread(prev[id]);
      const tid = next.activeThreadId;
      const threads = next.threads.map((t) =>
        t.id === tid
          ? {
              ...t,
              messages: [userMessage],
              title: prompt.slice(0, 48),
              updatedAt: Date.now(),
            }
          : t,
      );
      return { ...prev, [id]: { ...next, threads } };
    });
    void sendExpandedMessage([userMessage], id);
  }

  return (
    <div className={`relative flex h-dvh w-screen min-h-0 flex-col overflow-hidden bg-[var(--bg-page)] text-[var(--text-primary)] ${CONTENT_RAIL_OFFSET_CLASS}`}>
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-white/85 px-4 backdrop-blur-md sm:px-6">
        <button
          type="button"
          onClick={goHome}
          className="flex min-w-0 items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-brand-50"
        >
          <CoworkerAvatar id="buddy" size={28} />
          <span className="text-[15px] font-semibold tracking-tight text-ink">Buddy</span>
        </button>
        <div className="hidden min-w-0 flex-1 justify-center px-4 sm:flex">
          {buddyView === "chat" ? (
            <button type="button" onClick={backToAnalytics} className="btn btn-secondary btn-sm">
              <BackIcon />
              Back to analytics
            </button>
          ) : (
            <p className="truncate text-[12px] text-ink-subtle">Portfolio · drafts stay unsent</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setOnboardingOpen(true)}
          >
            Tour
          </button>
          <button type="button" className="btn btn-primary" onClick={startBuddyNewChat}>
            <PlusIcon />
            <span className="hidden min-[420px]:inline">New chat</span>
          </button>
          <span className="hidden items-center gap-2 rounded-full border border-line bg-white py-1 pr-1.5 pl-1 sm:flex">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-[12px] font-semibold text-brand-800">
              {userInitial(userLabel)}
            </span>
            <span className="max-w-[140px] truncate text-[12px] text-ink-muted">{userLabel}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void signOut()}>
              Sign out
            </button>
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm sm:hidden"
            aria-label="Sign out"
            onClick={() => void signOut()}
          >
            <SignOutIcon />
          </button>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col">
        <WorkspaceDropTarget active={dragTargetActive} botName={draggingBotName} />

        {buddyView === "analytics" ? (
          <Panel className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-8 pt-6 sm:px-8 lg:px-10">
            <div className="flex w-full min-h-0 flex-1 flex-col gap-6">
              <div className="flex flex-col items-start text-left lg:flex-row lg:items-center lg:justify-between lg:gap-6">
                <div className="flex items-start gap-4">
                  <CoworkerAvatar id="buddy" size={52} className="shrink-0" />
                  <div>
                    <p className="eyebrow">Home</p>
                    <h1 className="page-title mt-1">Buddy</h1>
                    <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-ink-muted">
                      Portfolio health, drill-downs, and cross-project questions. Hermes, Athena, and Hercules
                      sit in the rail when you need a sub-agent.
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 lg:mt-0">
                  <button type="button" className="btn btn-primary" onClick={startBuddyNewChat}>
                    <PlusIcon />
                    New chat
                  </button>
                  {botChats.buddy.threads.length > 0 ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setHistoryOpen((v) => !v)}
                      aria-expanded={historyOpen}
                    >
                      Chat history
                      <span className="badge tabular-nums">{botChats.buddy.threads.length}</span>
                    </button>
                  ) : null}
                </div>
                {historyOpen ? (
                  <BuddyHistoryList
                    threads={botChats.buddy.threads}
                    activeId={botChats.buddy.activeThreadId}
                    onSelect={openBuddyThread}
                  />
                ) : null}
              </div>
              <ProgramAnalyticsDashboard
                workspace={
                  portfolio
                    ? {
                        projects: portfolio.projects,
                        raidByProject: portfolio.raidByProject,
                        decisionsByProject: portfolio.decisionsByProject,
                      }
                    : null
                }
                onAskAthena={(prompt) => openBotWithPrompt("athena", prompt)}
                onSendToHercules={(prompt) => openBotWithPrompt("hercules", prompt)}
              />
            </div>
          </Panel>
        ) : (
          <>
            <Panel
              ref={feedRef}
              className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-12"
            >
              <div className="mx-auto w-full max-w-4xl lg:max-w-5xl">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:hidden">
                  <button type="button" onClick={backToAnalytics} className="btn btn-ghost btn-sm">
                    <BackIcon />
                    Analytics
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setHistoryOpen((v) => !v)}
                  >
                    History
                  </button>
                </div>
                {historyOpen ? (
                  <BuddyHistoryList
                    threads={botChats.buddy.threads}
                    activeId={botChats.buddy.activeThreadId}
                    onSelect={openBuddyThread}
                  />
                ) : null}
                {buddyMessages.map((m, i) => (
                  <div
                    key={`${m.role}-${i}`}
                    className={`mb-3 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                        m.role === "user"
                          ? "user-bubble rounded-br-md"
                          : "assistant-bubble rounded-bl-md"
                      }`}
                    >
                      <MarkdownContent content={m.content} />
                    </div>
                  </div>
                ))}
                {loading ? <TypingLine name="Buddy" /> : null}
                {status ? <ErrorNote message={status} /> : null}
              </div>
            </Panel>
            <Panel className="shrink-0 border-t border-line bg-white/90 px-4 py-4 backdrop-blur-sm sm:px-8 lg:px-12">
              <div className="composer mx-auto flex w-full max-w-4xl items-end gap-2 px-2 py-2 lg:max-w-5xl">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setUploadOpen(true)}
                >
                  Files
                </button>
                <textarea
                  ref={composerRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  rows={1}
                  placeholder="Ask Buddy anything about your program…"
                  className="max-h-28 min-w-0 flex-1 resize-none border-0 bg-transparent px-1 py-2 text-[14px] outline-none placeholder:text-ink-subtle"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendBuddyMessage();
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={loading || !input.trim()}
                  className="btn-icon-round disabled:opacity-35"
                  onClick={() => void sendBuddyMessage()}
                  aria-label="Send"
                >
                  <SendIcon />
                </button>
              </div>
            </Panel>
          </>
        )}
      </main>

      <FloatingBots
        onExpand={onExpandBot}
        dragTargetActive={dragTargetActive}
        setDragTargetActive={setDragTargetActive}
        setDraggingBotName={setDraggingBotName}
      />

      {expandedBot ? (
        <ExpandedBotWorkspace
          botId={expandedBot}
          botChats={botChats}
          setBotChats={setBotChats}
          pushback={pushback}
          onPushbackChange={(v) => void onPushbackChange(v)}
          portfolio={portfolio}
          portfolioError={portfolioError}
          loading={loading}
          status={status}
          onClose={() => setExpandedBot(null)}
          onSwitchBot={(id) => {
            if (isFloatingBotId(id)) setExpandedBot(id);
          }}
          onSend={sendExpandedMessage}
          onOpenUpload={() => setUploadOpen(true)}
        />
      ) : null}

      <OnboardingFlow
        open={onboardingOpen}
        pushback={pushback}
        onPushbackChange={(level) => void onPushbackChange(level)}
        onComplete={finishOnboarding}
      />

      {uploadOpen ? (
        <UploadModal
          uploadLabel={uploadLabel}
          setUploadLabel={setUploadLabel}
          uploadFile={uploadFile}
          setUploadFile={setUploadFile}
          loading={loading}
          onSubmit={() => void submitUpload()}
          onClose={() => setUploadOpen(false)}
        />
      ) : null}
    </div>
  );
}

function BuddyHistoryList({
  threads,
  activeId,
  onSelect,
}: {
  threads: import("@/lib/thread-storage").ChatThread[];
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  if (threads.length === 0) return null;
  return (
    <ul className="card mt-4 w-full max-w-md space-y-1 p-2 text-left">
      {threads.map((t) => (
        <li key={t.id}>
          <button
            type="button"
            onClick={() => onSelect(t.id)}
            className={`w-full rounded-lg px-3 py-2 text-left ${
              t.id === activeId ? "bg-brand-50 ring-1 ring-brand-200" : "hover:bg-surface-muted"
            }`}
          >
            <p className="truncate text-[13px] font-medium text-ink">{t.title}</p>
            <p className="truncate text-[11px] text-ink-muted">
              {lastPreview(t.messages) || formatRelativeTime(t.updatedAt)}
            </p>
          </button>
        </li>
      ))}
    </ul>
  );
}

function UploadModal({
  uploadLabel,
  setUploadLabel,
  uploadFile,
  setUploadFile,
  loading,
  onSubmit,
  onClose,
}: {
  uploadLabel: string;
  setUploadLabel: (v: string) => void;
  uploadFile: File | null;
  setUploadFile: (f: File | null) => void;
  loading: boolean;
  onSubmit: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="presentation"
    >
      <button type="button" className="scrim absolute inset-0" aria-label="Close upload" onClick={onClose} />
      <Panel
        className="card relative w-full max-w-[420px] p-5 shadow-overlay"
        role="dialog"
        aria-labelledby="upload-title"
      >
        <h2 id="upload-title" className="text-[17px] font-semibold tracking-tight text-ink">
          Upload transcript
        </h2>
        <p className="mt-1 text-[13px] text-ink-muted">.txt, .md, .csv, or .json</p>
        <label className="mt-4 block text-[13px] text-ink">
          <span className="field-label">Label</span>
          <input
            className="input"
            value={uploadLabel}
            onChange={(e) => setUploadLabel(e.target.value)}
          />
        </label>
        <input
          type="file"
          accept=".txt,.md,.csv,.json"
          className="mt-3 w-full text-[13px] text-ink-muted"
          onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
        />
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            disabled={!uploadFile || loading}
            className="btn btn-primary"
            onClick={onSubmit}
          >
            Upload
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </Panel>
    </div>
  );
}

function Panel({
  children,
  className,
  ref,
  role,
  "aria-labelledby": labelledBy,
}: {
  children: React.ReactNode;
  className?: string;
  ref?: React.Ref<HTMLDivElement>;
  role?: string;
  "aria-labelledby"?: string;
}) {
  return (
    <div ref={ref} className={className} role={role} aria-labelledby={labelledBy}>
      {children}
    </div>
  );
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function userInitial(label: string): string {
  const ch = label.trim()[0];
  return ch ? ch.toUpperCase() : "?";
}

function SendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M15 6 9 12l6 6" />
    </svg>
  );
}

function SignOutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M9 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3M14 16l4-4-4-4M18 12H9" />
    </svg>
  );
}

function TypingLine({ name }: { name: string }) {
  return (
    <p className="flex items-center gap-2 text-[13px] text-ink-muted">
      <span className="inline-flex gap-1" aria-hidden>
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </span>
      {name} is typing…
    </p>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <p className="mt-2 rounded-lg border border-[#fecdd3] bg-danger-soft px-3 py-2 text-[13px] text-[#be123c]" role="alert">
      {message}
    </p>
  );
}