"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import { ExpandedBotWorkspace } from "@/components/expanded-bot-workspace";
import {
  FloatingBots,
  WorkspaceDropTarget,
} from "@/components/floating-bots";
import { MarkdownContent } from "@/components/markdown-content";
import {
  PROMPT_TABS,
  QUICK_PROMPTS,
  type PromptCategory,
} from "@/lib/quick-prompts";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  ensureActiveThread,
  loadBotChats,
  loadMainCanvas,
  saveBotChats,
  saveMainCanvas,
  type BotChatsState,
  type ChatMessage,
  type MainCanvasState,
} from "@/lib/thread-storage";
import {
  COWORKERS,
  coworkerById,
  type CoworkerId,
} from "@buddy/lib/coworkers/definitions";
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

export function BuddyWorkspace() {
  const [mainCanvas, setMainCanvas] = useState<MainCanvasState>(() =>
    loadMainCanvas(),
  );
  const [botChats, setBotChats] = useState<BotChatsState>(() => loadBotChats());
  const [expandedBot, setExpandedBot] = useState<CoworkerId | null>(null);
  const [input, setInput] = useState("");
  const [pushback, setPushback] = useState<PushbackLevel>("standard");
  const [loading, setLoading] = useState(false);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadLabel, setUploadLabel] = useState("transcript");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [promptSearch, setPromptSearch] = useState("");
  const [promptTab, setPromptTab] = useState<PromptCategory>("all");
  const [showQuickPrompts, setShowQuickPrompts] = useState(true);
  const [dragTargetActive, setDragTargetActive] = useState(false);
  const [draggingBotName, setDraggingBotName] = useState<string | null>(null);
  const [userLabel, setUserLabel] = useState("Signed in");
  const feedRef = useRef<HTMLDivElement>(null);

  const heroMode = mainCanvas.messages.length === 0;
  const activeCoworker = coworkerById(mainCanvas.coworkerId);

  const filteredPrompts = useMemo(() => {
    const q = promptSearch.trim().toLowerCase();
    return QUICK_PROMPTS.filter((p) => {
      if (promptTab !== "all" && p.category !== promptTab) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [promptSearch, promptTab]);

  useEffect(() => {
    saveMainCanvas(mainCanvas);
  }, [mainCanvas]);

  useEffect(() => {
    saveBotChats(botChats);
  }, [botChats]);

  useEffect(() => {
    if (!heroMode) {
      feedRef.current?.scrollTo({
        top: feedRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [mainCanvas.messages, loading, heroMode]);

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
    void createSupabaseBrowserClient().auth.getUser().then(({ data }) => {
      const u = data.user;
      if (u?.email) setUserLabel(u.email);
      else if (u?.user_metadata?.full_name) {
        setUserLabel(String(u.user_metadata.full_name));
      }
    });
  }, [loadPortfolio]);

  const chatApi = useCallback(
    async (
      messages: ChatMessage[],
      coworkerId: CoworkerId,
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

  const sendMainMessage = useCallback(
    async (overrideText?: string, coworkerOverride?: CoworkerId) => {
      const text = (overrideText ?? input).trim();
      if (!text || loading) return;
      const coworkerId = coworkerOverride ?? mainCanvas.coworkerId;
      const next: ChatMessage[] = [
        ...mainCanvas.messages,
        { role: "user", content: text },
      ];
      setMainCanvas({ coworkerId, messages: next });
      setInput("");
      setLoading(true);
      setStatus(null);
      setShowQuickPrompts(false);
      try {
        const reply = await chatApi(next, coworkerId);
        if (reply) {
          setMainCanvas({ coworkerId, messages: [...next, reply] });
        }
        await loadPortfolio();
      } catch (e) {
        setStatus(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    [chatApi, input, loadPortfolio, loading, mainCanvas.coworkerId, mainCanvas.messages],
  );

  const sendExpandedMessage = useCallback(
    async (messages: ChatMessage[], coworkerId: CoworkerId) => {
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

  async function runCheckIn() {
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/checkin", { method: "POST" });
      const data = (await res.json()) as {
        message?: ChatMessage;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      if (data.message) {
        setBotChats((prev) => {
          const { state, thread } = ensureActiveThread(prev.hermes);
          const updated = state.threads.map((t) =>
            t.id === thread.id
              ? {
                  ...t,
                  messages: [...t.messages, data.message!],
                  updatedAt: Date.now(),
                }
              : t,
          );
          return { ...prev, hermes: { ...state, threads: updated } };
        });
      }
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function submitUpload() {
    if (!uploadFile) return;
    setLoading(true);
    setStatus(null);
    const form = new FormData();
    form.set("file", uploadFile);
    form.set("label", uploadLabel);
    const targetId = expandedBot ?? mainCanvas.coworkerId;
    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      setUploadOpen(false);
      setUploadFile(null);
      const note = `Uploaded **${uploadFile.name}** (${formatBytes(uploadFile.size)}).`;
      if (expandedBot) {
        setBotChats((prev) => {
          const { state, thread } = ensureActiveThread(prev[targetId]);
          const updated = state.threads.map((t) =>
            t.id === thread.id
              ? {
                  ...t,
                  messages: [...t.messages, { role: "user", content: note }],
                  updatedAt: Date.now(),
                }
              : t,
          );
          return { ...prev, [targetId]: { ...state, threads: updated } };
        });
      } else {
        setMainCanvas((prev) => ({
          ...prev,
          messages: [...prev.messages, { role: "user", content: note }],
        }));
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

  function goHome() {
    setMainCanvas({ coworkerId: "buddy", messages: [] });
    setInput("");
    setStatus(null);
    setShowQuickPrompts(true);
    setExpandedBot(null);
  }

  function newMainChat() {
    setMainCanvas((prev) => ({ ...prev, messages: [] }));
    setInput("");
    setStatus(null);
    setShowQuickPrompts(true);
  }

  function onQuickPrompt(prompt: string, coworkerId: CoworkerId) {
    setMainCanvas((prev) => ({ ...prev, coworkerId }));
    void sendMainMessage(prompt, coworkerId);
  }

  return (
    <div className="relative flex h-screen min-h-0 w-full flex-col overflow-hidden bg-white text-[#111827]">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 sm:px-6">
        <button
          type="button"
          onClick={goHome}
          className="flex min-w-0 items-center gap-2 rounded-lg py-1 pr-2 hover:bg-[#F9FAFB]"
        >
          <CoworkerAvatar id="buddy" size={32} />
          <span className="text-[16px] font-semibold text-[#111827]">Buddy</span>
        </button>
        <div className="hidden min-w-0 flex-1 justify-center px-4 sm:flex sm:max-w-md">
          <span className="relative w-full">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="search"
              value={promptSearch}
              onChange={(e) => setPromptSearch(e.target.value)}
              placeholder="Search prompts"
              className="w-full rounded-full border border-[#E5E7EB] bg-[#FAFAFA] py-2 pl-9 pr-3 text-[13px] outline-none focus:border-[#D1D5DB]"
            />
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className="rounded-full bg-[#18181B] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[#27272A]"
            onClick={newMainChat}
          >
            + New chat
          </button>
          <span className="hidden items-center gap-2 rounded-full border border-[#E5E7EB] bg-white pl-1 pr-2 py-1 sm:flex">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F3F4F6] text-[12px] font-semibold text-[#111827]">
              {userInitial(userLabel)}
            </span>
            <span className="max-w-[120px] truncate text-[11px] text-[#6B7280]">
              {userLabel}
            </span>
            <button
              type="button"
              className="text-[11px] font-medium text-[#111827] hover:underline"
              onClick={() => void signOut()}
            >
              Sign out
            </button>
          </span>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col">
        <WorkspaceDropTarget active={dragTargetActive} botName={draggingBotName} />

        {heroMode ? (
          <Panel className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 pb-6 pt-10 sm:px-6">
            <div className="mb-6 flex flex-col items-center text-center">
              <span className="mb-4 inline-flex rounded-full bg-gradient-to-b from-[#F9FAFB] to-white p-2 shadow-sm">
                <CoworkerAvatar id="buddy" size={56} />
              </span>
              <h1 className="text-[26px] leading-tight text-[#111827]">
                <span className="font-semibold">Hello,</span>
                <br />
                <span className="font-normal text-[#6B7280]">How can I help?</span>
              </h1>
            </div>

            <div className="w-full max-w-2xl rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={3}
                placeholder="Your AI coworker is ready to help..."
                className="w-full resize-none border-0 bg-transparent text-[15px] text-[#111827] outline-none placeholder:text-[#9CA3AF]"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMainMessage();
                  }
                }}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F4F6] pt-3">
                <button
                  type="button"
                  className="rounded-full border border-[#E5E7EB] px-3 py-1.5 text-[12px] font-medium text-[#111827] hover:bg-[#F9FAFB]"
                  onClick={() => setUploadOpen(true)}
                >
                  Add Files
                </button>
                <label className="flex items-center gap-2 text-[12px] text-[#6B7280]">
                  <span className="hidden sm:inline">Coworker</span>
                  <select
                    value={mainCanvas.coworkerId}
                    onChange={(e) =>
                      setMainCanvas((prev) => ({
                        ...prev,
                        coworkerId: e.target.value as CoworkerId,
                      }))
                    }
                    className="rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 text-[12px] font-medium text-[#111827]"
                  >
                    {COWORKERS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={loading || !input.trim()}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#18181B] text-white disabled:opacity-35"
                  onClick={() => void sendMainMessage()}
                  aria-label="Send"
                >
                  <SendIcon />
                </button>
              </div>
            </div>

            {showQuickPrompts ? (
              <div className="mt-10 w-full max-w-4xl">
                <div className="mb-3 flex flex-wrap gap-2">
                  {PROMPT_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPromptTab(t.id)}
                      className={`rounded-full px-3 py-1 text-[12px] font-medium ${
                        promptTab === t.id
                          ? "bg-[#18181B] text-white"
                          : "border border-[#E5E7EB] text-[#6B7280] hover:bg-[#F9FAFB]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredPrompts.slice(0, 8).map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      className="rounded-xl border border-gray-200 bg-white/80 p-4 text-left hover:bg-gray-50"
                      onClick={() => onQuickPrompt(card.prompt, card.coworkerId)}
                    >
                      <PromptIcon id={card.id} />
                      <p className="mt-2 text-[13px] font-semibold text-[#111827]">
                        {card.title}
                      </p>
                      <p className="mt-1 text-[12px] leading-snug text-[#6B7280]">
                        {card.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </Panel>
        ) : (
          <>
            <Panel
              ref={feedRef}
              className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8"
            >
              <button
                type="button"
                className={`mb-4 rounded-full border border-[#E5E7EB] px-3 py-1 text-[12px] text-[#6B7280] hover:bg-[#F9FAFB] ${
                  showQuickPrompts ? "opacity-60" : ""
                }`}
                onClick={() => setShowQuickPrompts((v) => !v)}
              >
                {showQuickPrompts ? "Hide" : "Show"} quick prompts
              </button>
              {showQuickPrompts ? (
                <div className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredPrompts.slice(0, 4).map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      className="rounded-xl border border-gray-200 bg-white p-3 text-left text-[12px] hover:bg-gray-50"
                      onClick={() => onQuickPrompt(card.prompt, card.coworkerId)}
                    >
                      <span className="font-semibold text-[#111827]">{card.title}</span>
                    </button>
                  ))}
                </div>
              ) : null}
              {mainCanvas.messages.map((m, i) => (
                <div
                  key={`${m.role}-${i}`}
                  className={`mb-3 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                      m.role === "user"
                        ? "rounded-br-md bg-[#18181B] text-white"
                        : "rounded-bl-md border border-[#E5E7EB] bg-[#FAFAFA] text-[#111827]"
                    }`}
                  >
                    <MarkdownContent content={m.content} />
                  </div>
                </div>
              ))}
              {loading ? (
                <p className="text-[13px] text-[#6B7280]">
                  {activeCoworker.name} is typing…
                </p>
              ) : null}
              {status ? (
                <p className="mt-2 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#B91C1C]">
                  {status}
                </p>
              ) : null}
            </Panel>
            <Panel className="shrink-0 border-t border-[#E5E7EB] bg-white px-4 py-4 sm:px-8">
              <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-3 py-2 shadow-sm">
                <button
                  type="button"
                  className="rounded-lg px-2 py-1 text-[12px] text-[#6B7280] hover:bg-[#F9FAFB]"
                  onClick={() => setUploadOpen(true)}
                >
                  Files
                </button>
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  rows={1}
                  placeholder={`Message ${activeCoworker.name}`}
                  className="max-h-28 min-w-0 flex-1 resize-none border-0 bg-transparent text-[14px] outline-none"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMainMessage();
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={loading || !input.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-white disabled:opacity-35"
                  onClick={() => void sendMainMessage()}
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
        onExpand={(id) => setExpandedBot(id)}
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
          onSwitchBot={setExpandedBot}
          onSend={sendExpandedMessage}
          onRunCheckIn={runCheckIn}
          onOpenUpload={() => setUploadOpen(true)}
        />
      ) : null}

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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/25 p-4"
      role="presentation"
    >
      <Panel
        className="w-full max-w-[420px] rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-lg"
        role="dialog"
        aria-labelledby="upload-title"
      >
        <h2 id="upload-title" className="text-[17px] font-semibold text-[#111827]">
          Upload transcript
        </h2>
        <p className="mt-1 text-[13px] text-[#6B7280]">.txt, .md, .csv, or .json</p>
        <label className="mt-4 block text-[13px] text-[#111827]">
          Label
          <input
            className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
            value={uploadLabel}
            onChange={(e) => setUploadLabel(e.target.value)}
          />
        </label>
        <input
          type="file"
          accept=".txt,.md,.csv,.json"
          className="mt-3 w-full text-[13px]"
          onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
        />
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            disabled={!uploadFile || loading}
            className="rounded-lg bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-40"
            onClick={onSubmit}
          >
            Upload
          </button>
          <button
            type="button"
            className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-[13px]"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </Panel>
    </div>
  );
}

function PromptIcon({ id }: { id: string }) {
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] text-[#6B7280]">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        {id.includes("raid") ? (
          <path d="M12 9v4m0 4h.01M10.3 4.7h3.4L20 10v8a2 2 0 01-2 2H6a2 2 0 01-2-2v-8l6.3-5.3z" />
        ) : id.includes("check") || id.includes("morning") ? (
          <circle cx="12" cy="12" r="9" />
        ) : (
          <path d="M4 6h16M4 12h10M4 18h14" />
        )}
      </svg>
    </span>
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

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3-3" />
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