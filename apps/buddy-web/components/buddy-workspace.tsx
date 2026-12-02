"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import { MarkdownContent } from "@/components/markdown-content";
import {
  lastPreview,
  loadThreads,
  loadUnread,
  saveThreads,
  saveUnread,
  type ChatMessage,
  type ThreadsState,
  type UnreadState,
} from "@/lib/thread-storage";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  COWORKERS,
  coworkerById,
  type CoworkerId,
} from "@buddy/lib/coworkers/definitions";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";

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

const PUSHBACK_LABELS: { value: PushbackLevel; label: string }[] = [
  { value: "gentle", label: "Gentle" },
  { value: "standard", label: "Standard" },
  { value: "tough", label: "Tough" },
];

export function BuddyWorkspace() {
  const [threads, setThreads] = useState<ThreadsState>(() => loadThreads());
  const [unread, setUnread] = useState<UnreadState>(() => loadUnread());
  const [coworkerId, setCoworkerId] = useState<CoworkerId>("buddy");
  const [input, setInput] = useState("");
  const [pushback, setPushback] = useState<PushbackLevel>("standard");
  const [loading, setLoading] = useState(false);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [uploadLabel, setUploadLabel] = useState("transcript");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [memoryTab, setMemoryTab] = useState<MemoryTab>("projects");
  const [userLabel, setUserLabel] = useState("Signed in");
  const feedRef = useRef<HTMLDivElement>(null);

  const activeCoworker = coworkerById(coworkerId);
  const messages = threads[coworkerId];

  const filteredCoworkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [...COWORKERS];
    return COWORKERS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q),
    );
  }, [search]);

  const raidCount = useMemo(() => {
    if (!portfolio) return 0;
    return Object.values(portfolio.raidByProject).reduce(
      (n, items) => n + items.length,
      0,
    );
  }, [portfolio]);

  const decisionCount = useMemo(() => {
    if (!portfolio) return 0;
    return Object.values(portfolio.decisionsByProject).reduce(
      (n, items) => n + items.length,
      0,
    );
  }, [portfolio]);

  useEffect(() => {
    saveThreads(threads);
  }, [threads]);

  useEffect(() => {
    saveUnread(unread);
  }, [unread]);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading, coworkerId]);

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
      else if (u?.user_metadata?.full_name) setUserLabel(String(u.user_metadata.full_name));
    });
  }, [loadPortfolio]);

  function selectCoworker(id: CoworkerId) {
    setCoworkerId(id);
    setMobileSidebar(false);
    setUnread((prev) => ({ ...prev, [id]: false }));
  }

  function patchThread(id: CoworkerId, next: ChatMessage[]) {
    setThreads((prev) => ({ ...prev, [id]: next }));
  }

  async function sendMessage(overrideText?: string) {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;
    const nextMessages: ChatMessage[] = [
      ...threads[coworkerId],
      { role: "user", content: text },
    ];
    patchThread(coworkerId, nextMessages);
    setInput("");
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages,
          pushbackLevel: pushback,
          coworkerId,
        }),
      });
      const data = (await res.json()) as {
        message?: ChatMessage;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      if (data.message) {
        patchThread(coworkerId, [...nextMessages, data.message]);
      }
      await loadPortfolio();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function runCheckIn() {
    setCoworkerId("hermes");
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
        setThreads((prev) => ({
          ...prev,
          hermes: [...prev.hermes, data.message!],
        }));
        setUnread((prev) => ({ ...prev, hermes: true }));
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
    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      setUploadOpen(false);
      setUploadFile(null);
      const note = `Uploaded **${uploadFile.name}** (${formatBytes(uploadFile.size)}).`;
      patchThread(coworkerId, [
        ...threads[coworkerId],
        { role: "user", content: note },
      ]);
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

  function seedComposer(text: string) {
    setInput(text);
    setCoworkerId(coworkerId);
  }

  function startFreshThread() {
    patchThread(coworkerId, []);
    setInput("");
    setStatus(null);
  }

  return (
    <div className="flex h-screen min-h-0 w-full overflow-hidden bg-white text-[#111827]">
      {mobileSidebar ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/25 lg:hidden"
          aria-label="Close sidebar"
          onClick={() => setMobileSidebar(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] shrink-0 flex-col border-r border-[#E5E7EB] bg-[#F7F7F8] transition-transform lg:relative lg:z-0 lg:translate-x-0 ${
          mobileSidebar ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <span className="pt-3.5 px-3 pb-2.5 flex items-center gap-2">
          <span className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search coworkers"
              className="w-full rounded-lg border-0 bg-[#ECECEE] py-2 pl-9 pr-3 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:ring-2 focus:ring-[#D1D5DB]"
            />
          </span>
          <button
            type="button"
            title="New thread"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#111827] hover:bg-[#E5E7EB]"
            onClick={startFreshThread}
          >
            <PlusIcon />
          </button>
        </span>

        <div className="flex-1 overflow-y-auto px-2 pb-2">
          {filteredCoworkers.map((c) => {
            const preview = lastPreview(threads[c.id]);
            const isActive = c.id === coworkerId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => selectCoworker(c.id)}
                className={`mb-0.5 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                  isActive ? "bg-[#E5E7EB]/80" : "hover:bg-[#ECECEE]/80"
                }`}
              >
                <CoworkerAvatar id={c.id} size={38} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[14px] font-semibold text-[#111827]">
                      {c.name}
                    </span>
                    {unread[c.id] ? (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-[#3B82F6]"
                        aria-label="Unread"
                      />
                    ) : null}
                  </span>
                  <span className="block truncate text-[12px] text-[#6B7280]">
                    {preview || c.role}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <footer className="border-t border-[#E5E7EB] px-3 py-3">
          <button
            type="button"
            className="mb-1.5 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#ECECEE]"
            onClick={() => setUploadOpen(true)}
          >
            <UploadIcon className="text-[#6B7280]" />
            Upload transcript
          </button>
          <button
            type="button"
            className="mb-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#ECECEE]"
            onClick={() => setGuideOpen(true)}
          >
            <InfoIcon className="text-[#6B7280]" />
            How Buddy works
          </button>
          <ButtonRow className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8B5CF6] text-[13px] font-semibold text-white">
              {userInitial(userLabel)}
            </span>
            <span className="min-w-0 flex-1 truncate text-[12px] text-[#6B7280]">{userLabel}</span>
            <button
              type="button"
              className="shrink-0 rounded-lg px-2 py-1 text-[12px] font-medium text-[#111827] hover:bg-[#F7F7F8]"
              onClick={() => void signOut()}
            >
              Sign out
            </button>
          </ButtonRow>
        </footer>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#ECECEE] px-4 lg:px-5">
          <span className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              className="mr-1 rounded-lg p-1.5 lg:hidden"
              aria-label="Open sidebar"
              onClick={() => setMobileSidebar(true)}
            >
              <MenuIcon />
            </button>
            <CoworkerAvatar id={coworkerId} size={32} />
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-[#111827]">
                {activeCoworker.name}
              </span>
              <span className="mt-0.5 inline-block max-w-[min(100%,280px)] truncate rounded-full bg-[#F2F2F4] px-2 py-0.5 text-[11px] text-[#6B7280]">
                {activeCoworker.title}
              </span>
            </span>
          </span>
          <span className="flex items-center gap-2">
            <PushbackControl value={pushback} onChange={onPushbackChange} disabled={loading} />
            <button
              type="button"
              className="hidden rounded-lg border border-[#E5E7EB] p-2 text-[#111827] hover:bg-[#F7F7F8] sm:flex"
              aria-label={inspectorOpen ? "Hide inspector" : "Show inspector"}
              onClick={() => setInspectorOpen((v) => !v)}
            >
              <PanelIcon />
            </button>
          </span>
        </header>

        <ButtonRow
          ref={feedRef}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-5 lg:px-6"
        >
          {messages.length === 0 ? (
            <EmptyState
              coworkerId={coworkerId}
              onStarter={(p) => void sendMessage(p)}
              disabled={loading}
            />
          ) : (
            <>
              <p className="mb-4 text-center text-[11px] text-[#9CA3AF]">Today</p>
              {messages.map((m, i) => (
                <div
                  key={`${m.role}-${i}`}
                  className={`mb-3 flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed sm:max-w-[75%] ${
                      m.role === "user"
                        ? "rounded-br-sm bg-[#0A0A0A] text-white"
                        : "rounded-bl-sm bg-[#F2F2F4] text-[#111827]"
                    }`}
                  >
                    {m.role === "assistant" ? (
                      <MarkdownContent content={m.content} />
                    ) : (
                      <MarkdownContent content={m.content} />
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
          {loading ? (
            <p className="mb-2 text-[13px] text-[#6B7280]">
              {activeCoworker.name} is typing…
            </p>
          ) : null}
          {status ? (
            <p className="mb-2 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#B91C1C]">
              {status}
            </p>
          ) : null}
        </ButtonRow>

        <ButtonRow className="shrink-0 px-4 pb-4 pt-2 lg:px-5">
          <ButtonRow className="flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1.5 shadow-sm focus-within:border-[#9CA3AF]">
            <button
              type="button"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#111827] hover:bg-[#F7F7F8]"
              aria-label="Upload"
              onClick={() => setUploadOpen(true)}
            >
              <PlusIcon />
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${activeCoworker.name}`}
              className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-[#111827] placeholder:text-[#9CA3AF] outline-none"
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
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white disabled:opacity-35"
              onClick={() => void sendMessage()}
              aria-label="Send"
            >
              <SendIcon />
            </button>
          </ButtonRow>
        </ButtonRow>
      </main>

      {inspectorOpen ? (
        <aside className="hidden w-[296px] shrink-0 flex-col border-l border-[#ECECEE] bg-white lg:flex">
          <InspectorPane
            coworkerName={activeCoworker.name}
            pushback={pushback}
            portfolio={portfolio}
            portfolioError={portfolioError}
            raidCount={raidCount}
            decisionCount={decisionCount}
            memoryTab={memoryTab}
            setMemoryTab={setMemoryTab}
            onClose={() => setInspectorOpen(false)}
            onRunCheckIn={() => void runCheckIn()}
            onUpload={() => setUploadOpen(true)}
            onSeed={seedComposer}
            loading={loading}
          />
        </aside>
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

      {guideOpen ? <GuideModal onClose={() => setGuideOpen(false)} /> : null}
    </div>
  );
}

function InspectorPane({
  coworkerName,
  pushback,
  portfolio,
  portfolioError,
  raidCount,
  decisionCount,
  memoryTab,
  setMemoryTab,
  onClose,
  onRunCheckIn,
  onUpload,
  onSeed,
  loading,
}: {
  coworkerName: string;
  pushback: PushbackLevel;
  portfolio: Portfolio | null;
  portfolioError: string | null;
  raidCount: number;
  decisionCount: number;
  memoryTab: MemoryTab;
  setMemoryTab: (t: MemoryTab) => void;
  onClose: () => void;
  onRunCheckIn: () => void;
  onUpload: () => void;
  onSeed: (text: string) => void;
  loading: boolean;
}) {
  const projectCount = portfolio?.projects.length ?? 0;

  return (
    <>
      <span className="flex h-14 items-center justify-between border-b border-[#ECECEE] px-4">
        <span className="text-[14px] font-semibold text-[#111827]">{coworkerName}</span>
        <button
          type="button"
          className="rounded-lg px-2 py-1 text-xl leading-none text-[#6B7280] hover:bg-[#F7F7F8]"
          aria-label="Close inspector"
          onClick={onClose}
        >
          ×
        </button>
      </span>
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
          Routines
        </h3>
        <RoutineRow
          icon={<ClockIcon />}
          title="Morning portfolio check-in"
          subtitle="Weekdays at 9:00 AM PT"
          action={
            <button
              type="button"
              disabled={loading}
              className="rounded-lg bg-[#111827] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#0A0A0A] disabled:opacity-40"
              onClick={onRunCheckIn}
            >
              Run
            </button>
          }
        />
        <RoutineRow
          icon={<StatusIcon />}
          title="Pushback pre-flight"
          subtitle={`Active · ${pushback}`}
        />
        <RoutineRow
          icon={<UploadIcon className="text-[#22C55E]" />}
          title="Transcript ingestion"
          subtitle="TXT, MD, CSV, JSON"
          action={
            <button
              type="button"
              className="rounded-lg border border-[#E5E7EB] px-3 py-1 text-[12px] font-medium text-[#111827] hover:bg-[#F7F7F8]"
              onClick={onUpload}
            >
              Upload
            </button>
          }
        />

        <h3 className="mb-2 mt-6 text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">
          Memory
        </h3>
        <MemoryTabs
          tab={memoryTab}
          setTab={setMemoryTab}
          projectCount={projectCount}
          raidCount={raidCount}
          decisionCount={decisionCount}
        />
        {portfolioError ? (
          <p className="mt-2 text-[12px] text-[#B91C1C]">{portfolioError}</p>
        ) : null}
        <MemoryBody
          tab={memoryTab}
          portfolio={portfolio}
          onSeed={onSeed}
        />
      </div>
    </>
  );
}

function MemoryTabs({
  tab,
  setTab,
  projectCount,
  raidCount,
  decisionCount,
}: {
  tab: MemoryTab;
  setTab: (t: MemoryTab) => void;
  projectCount: number;
  raidCount: number;
  decisionCount: number;
}) {
  const tabs: { id: MemoryTab; label: string; count: number }[] = [
    { id: "projects", label: "Projects", count: projectCount },
    { id: "raid", label: "RAID", count: raidCount },
    { id: "decisions", label: "Decisions", count: decisionCount },
  ];
  return (
    <span className="mb-3 flex rounded-lg border border-[#E5E7EB] bg-[#F7F7F8] p-0.5">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => setTab(t.id)}
          className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-medium ${
            tab === t.id ? "bg-white text-[#111827] shadow-sm" : "text-[#6B7280]"
          }`}
        >
          {t.label}
          {t.count > 0 ? (
            <span className="ml-1 text-[#9CA3AF]">{t.count}</span>
          ) : null}
        </button>
      ))}
    </span>
  );
}

function MemoryBody({
  tab,
  portfolio,
  onSeed,
}: {
  tab: MemoryTab;
  portfolio: Portfolio | null;
  onSeed: (text: string) => void;
}) {
  if (!portfolio) {
    return <p className="text-[12px] text-[#6B7280]">Loading memory…</p>;
  }

  if (tab === "projects") {
    if (portfolio.projects.length === 0) {
      return (
        <SeedButton
          label="+ Add a project in chat"
          onClick={() =>
            onSeed(
              "Help me add my first project to the portfolio: ask for name, goal, and a sensible hybrid approach.",
            )
          }
        />
      );
    }
    return (
      <ul className="space-y-2">
        {portfolio.projects.map((p) => (
          <li
            key={p.id}
            className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#111827]"
          >
            <strong>{p.name}</strong>
            {p.goal ? (
              <p className="mt-0.5 text-[12px] text-[#6B7280]">{p.goal}</p>
            ) : null}
          </li>
        ))}
      </ul>
    );
  }

  if (tab === "raid") {
    const allRaid = Object.values(portfolio.raidByProject).flat();
    if (allRaid.length === 0) {
      return (
        <SeedButton
          label="+ Log a risk in chat"
          onClick={() =>
            onSeed(
              "I want to log a RAID item — ask which project and walk me through it with pushback first.",
            )
          }
        />
      );
    }
    return (
      <ul className="space-y-2">
        {allRaid.slice(0, 12).map((r) => (
          <li
            key={r.id}
            className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-[12px] text-[#111827]"
          >
            <span className="font-semibold text-[#6B7280]">{r.kind}</span> {r.title}
            <span className="text-[#9CA3AF]"> ({r.status})</span>
          </li>
        ))}
      </ul>
    );
  }

  const allDecisions = Object.values(portfolio.decisionsByProject).flat();
  if (allDecisions.length === 0) {
    return (
      <SeedButton
        label="+ Record a decision in chat"
        onClick={() =>
          onSeed("Help me record a decision with context, options considered, and tripwires.")
        }
      />
    );
  }
  return (
    <ul className="space-y-2">
      {allDecisions.slice(0, 10).map((d) => (
        <li
          key={d.id}
          className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-[12px] text-[#111827]"
        >
          {d.decision}
        </li>
      ))}
    </ul>
  );
}

function SeedButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="w-full rounded-lg border border-dashed border-[#D1D5DB] px-3 py-2 text-left text-[12px] font-medium text-[#111827] hover:bg-[#F7F7F8]"
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function RoutineRow({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-[#111827]">{title}</p>
        <p className="text-[11px] text-[#6B7280]">{subtitle}</p>
      </span>
      {action}
    </div>
  );
}

function EmptyState({
  coworkerId,
  onStarter,
  disabled,
}: {
  coworkerId: CoworkerId;
  onStarter: (prompt: string) => void;
  disabled: boolean;
}) {
  const c = coworkerById(coworkerId);
  return (
    <ButtonRow className="flex flex-col items-center px-2 py-10 text-center">
      <CoworkerAvatar id={coworkerId} size={72} className="mb-4" />
      <p className="mb-6 max-w-md text-[15px] text-[#6B7280]">{c.role}</p>
      <ButtonRow className="flex flex-wrap justify-center gap-2">
        {c.starters.map((s) => (
          <button
            key={s.label}
            type="button"
            disabled={disabled}
            className="rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[13px] text-[#111827] hover:bg-[#F7F7F8] disabled:opacity-40"
            onClick={() => onStarter(s.prompt)}
          >
            {s.label}
          </button>
        ))}
      </ButtonRow>
    </ButtonRow>
  );
}

function PushbackControl({
  value,
  onChange,
  disabled,
}: {
  value: PushbackLevel;
  onChange: (v: PushbackLevel) => void;
  disabled: boolean;
}) {
  return (
    <span className="hidden items-center rounded-full border border-[#E5E7EB] bg-[#F7F7F8] p-0.5 sm:flex">
      {PUSHBACK_LABELS.map((p) => (
        <button
          key={p.value}
          type="button"
          disabled={disabled}
          onClick={() => void onChange(p.value)}
          className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
            value === p.value
              ? "bg-white text-[#111827] shadow-sm"
              : "text-[#6B7280]"
          }`}
        >
          {p.label}
        </button>
      ))}
    </span>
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
    <ButtonRow className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4" role="presentation">
      <ButtonRow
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
            className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-[#111827]"
            value={uploadLabel}
            onChange={(e) => setUploadLabel(e.target.value)}
          />
        </label>
        <input
          type="file"
          accept=".txt,.md,.csv,.json"
          className="mt-3 w-full text-[13px] text-[#111827]"
          onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
        />
        {uploadFile ? (
          <FileAttachmentCard name={uploadFile.name} size={uploadFile.size} />
        ) : null}
        <ButtonRow className="mt-5 flex gap-2">
          <button
            type="button"
            disabled={!uploadFile || loading}
            className="rounded-lg bg-[#0A0A0A] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-40"
            onClick={onSubmit}
          >
            Upload
          </button>
          <button
            type="button"
            className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-[13px] text-[#111827]"
            onClick={onClose}
          >
            Cancel
          </button>
        </ButtonRow>
      </ButtonRow>
    </ButtonRow>
  );
}

function FileAttachmentCard({ name, size }: { name: string; size: number }) {
  return (
    <ButtonRow className="mt-3 flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5">
      <span className="rounded-md bg-[#DBEAFE] px-2 py-1 text-[11px] font-semibold text-[#1D4ED8]">
        FILE
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] text-[#111827]">{name}</span>
      <span className="text-[11px] text-[#9CA3AF]">{formatBytes(size)}</span>
    </ButtonRow>
  );
}

function GuideModal({ onClose }: { onClose: () => void }) {
  return (
    <ButtonRow className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4">
      <ButtonRow className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#111827]">How Buddy works</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#6B7280]">
          Buddy is your program management partner. Pick a coworker in the sidebar — Buddy routes work,
          Hermes handles check-ins, Athena sharpens strategy, and Hercules keeps RAID hygiene. Memory
          (projects, RAID, decisions) stays in sync across all four threads.
        </p>
        <button
          type="button"
          className="mt-4 rounded-lg bg-[#111827] px-4 py-2 text-[13px] font-medium text-white"
          onClick={onClose}
        >
          Got it
        </button>
      </ButtonRow>
    </ButtonRow>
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

function ButtonRow({
  children,
  className,
  ref,
  role,
  "aria-labelledby": labelledBy,
}: {
  children: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
  role?: string;
  "aria-labelledby"?: string;
}) {
  return (
    <div ref={ref} className={className} role={role} aria-labelledby={labelledBy}>
      {children}
    </div>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3-3" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14M5 12h14" />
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

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function PanelIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16" />
    </svg>
  );
}

function UploadIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="16" height="16" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 16V4M8 8l4-4 4 4M4 20h16" />
    </svg>
  );
}

function InfoIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="16" height="16" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10v6M12 7h.01" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function StatusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22C55E" strokeWidth="2">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}