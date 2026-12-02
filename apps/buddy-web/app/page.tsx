"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  COWORKERS,
  ONBOARDING_STARTERS,
  type CoworkerId,
  coworkerById,
} from "@buddy/lib/coworkers/definitions";
import { useCallback, useEffect, useState } from "react";

type PushbackLevel = "gentle" | "standard" | "tough";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type Project = { id: string; name: string; goal: string | null };
type RaidItem = { id: string; kind: string; title: string; status: string };
type Decision = { id: string; decision: string };

type Portfolio = {
  projects: Project[];
  raidByProject: Record<string, RaidItem[]>;
  decisionsByProject: Record<string, Decision[]>;
};

export default function HomePage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [pushback, setPushback] = useState<PushbackLevel>("standard");
  const [coworkerId, setCoworkerId] = useState<CoworkerId>("buddy");
  const [loading, setLoading] = useState(false);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadLabel, setUploadLabel] = useState("transcript");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(true);

  const activeCoworker = coworkerById(coworkerId);
  const portfolioEmpty =
    portfolio !== null && portfolio.projects.length === 0;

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
  }, [loadPortfolio]);

  useEffect(() => {
    if (portfolioEmpty) setShowOnboarding(true);
  }, [portfolioEmpty]);

  async function sendMessage(overrideText?: string) {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;
    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: text },
    ];
    setMessages(nextMessages);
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
        setMessages([...nextMessages, data.message]);
      }
      await loadPortfolio();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function applyStarter(prompt: string, nextCoworker?: CoworkerId) {
    if (nextCoworker) setCoworkerId(nextCoworker);
    setInput(prompt);
    if (prompt.toLowerCase().includes("transcript")) {
      setUploadOpen(true);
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
        setMessages((prev) => [...prev, data.message!]);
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
      setStatus("Upload recorded.");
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

  return (
    <div className="layout">
      <div className="chat-panel">
        <header className="chat-header">
          <div style={{ flex: "1 1 140px" }}>
            <h1>Buddy</h1>
            <p className="muted" style={{ margin: "0.25rem 0 0" }}>
              Chatting with{" "}
              <strong>{activeCoworker.name}</strong> — {activeCoworker.title}
            </p>
          </div>
          <label className="toolbar">
            <span className="muted">Pushback</span>
            <select
              value={pushback}
              onChange={(e) =>
                void onPushbackChange(e.target.value as PushbackLevel)
              }
            >
              <option value="gentle">Gentle</option>
              <option value="standard">Standard</option>
              <option value="tough">Tough</option>
            </select>
          </label>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShowOnboarding((v) => !v)}
          >
            {showOnboarding ? "Hide guide" : "How Buddy works"}
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={loading}
            onClick={() => void runCheckIn()}
          >
            Run morning check-in
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setUploadOpen(true)}
          >
            Upload transcript
          </button>
          <button type="button" className="btn-ghost" onClick={() => void signOut()}>
            Sign out
          </button>
        </header>

        <div className="messages">
          <div className="coworker-grid" style={{ marginBottom: "0.5rem" }}>
            {COWORKERS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`coworker-card ${c.accent} ${coworkerId === c.id ? "active" : ""}`}
                onClick={() => setCoworkerId(c.id)}
              >
                <span className="label-upper">{c.title}</span>
                <h3>{c.name}</h3>
                <p className="role">{c.role}</p>
              </button>
            ))}
          </div>

          {showOnboarding ? (
            <div className="onboarding">
              <h2>Getting started</h2>
              <p className="muted" style={{ margin: 0 }}>
                Pick a coworker above, then try a starter. Buddy routes proactive work to
                Hermes, strategy to Athena, and RAID hygiene to Hercules.
              </p>
              <div className="starter-row">
                {ONBOARDING_STARTERS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    className="chip"
                    onClick={() => applyStarter(s.prompt, s.coworkerId)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="starter-row">
            {activeCoworker.starters.map((s) => (
              <button
                key={s.label}
                type="button"
                className="chip"
                disabled={loading}
                onClick={() => void sendMessage(s.prompt)}
              >
                {s.label}
              </button>
            ))}
          </div>

          {messages.length === 0 ? (
            <p className="muted" style={{ marginTop: "0.75rem" }}>
              Ask about your portfolio, decisions, or upcoming work. Buddy and the
              specialists use the same memory — each responds in character.
            </p>
          ) : null}
          {messages.map((m, i) => (
            <div key={`${m.role}-${i}`} className={`bubble ${m.role}`}>
              {m.content}
            </div>
          ))}
        </div>

        {status ? (
          <p className="error" style={{ padding: "0 1.25rem" }}>
            {status}
          </p>
        ) : null}

        <div className="composer">
          <textarea
            className="composer-pill"
            value={input}
            placeholder={`Message ${activeCoworker.name}…`}
            rows={2}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
          />
          <button
            type="button"
            className="btn"
            disabled={loading || !input.trim()}
            onClick={() => void sendMessage()}
          >
            Send
          </button>
        </div>
      </div>

      <aside className="side-panel">
        <div className="toolbar" style={{ marginBottom: "1rem" }}>
          <h2 style={{ margin: 0, flex: 1 }}>Portfolio</h2>
          <button type="button" className="btn-ghost" onClick={() => void loadPortfolio()}>
            Refresh
          </button>
        </div>
        {portfolioError ? <p className="error">{portfolioError}</p> : null}
        {!portfolio ? (
          <p className="muted">Loading…</p>
        ) : portfolio.projects.length === 0 ? (
          <div className="onboarding">
            <span className="label-upper">Empty portfolio</span>
            <p className="muted" style={{ margin: "0.5rem 0 0" }}>
              No projects yet — use &ldquo;Add my first project&rdquo; in the guide or ask{" "}
              {activeCoworker.name}.
            </p>
          </div>
        ) : (
          portfolio.projects.map((project) => (
            <PortfolioSection
              key={project.id}
              project={project}
              raid={portfolio.raidByProject[project.id] ?? []}
              decisions={portfolio.decisionsByProject[project.id] ?? []}
            />
          ))
        )}
      </aside>

      {uploadOpen ? (
        <div className="modal-backdrop" role="presentation">
          <div className="modal" role="dialog" aria-labelledby="upload-title">
            <h2 id="upload-title">Upload transcript</h2>
            <p className="muted">.txt, .md, .csv, or .json → buddy-uploads</p>
            <p>
              <label>
                Label
                <br />
                <input
                  value={uploadLabel}
                  onChange={(e) => setUploadLabel(e.target.value)}
                />
              </label>
            </p>
            <p>
              <input
                type="file"
                accept=".txt,.md,.csv,.json"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              />
            </p>
            <div className="toolbar">
              <button
                type="button"
                className="btn"
                disabled={!uploadFile || loading}
                onClick={() => void submitUpload()}
              >
                Upload
              </button>
              <button type="button" className="btn-ghost" onClick={() => setUploadOpen(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PortfolioSection({
  project,
  raid,
  decisions,
}: {
  project: Project;
  raid: RaidItem[];
  decisions: Decision[];
}) {
  return (
    <div className="section">
      <h3>{project.name}</h3>
      {project.goal ? <p className="muted">{project.goal}</p> : null}
      <p className="muted">RAID ({raid.length})</p>
      <ul className="card-list">
        {raid.slice(0, 8).map((r) => (
          <li key={r.id} className="card">
            <strong>{r.kind}</strong>: {r.title}{" "}
            <span className="muted">({r.status})</span>
          </li>
        ))}
      </ul>
      <p className="muted">Decisions ({decisions.length})</p>
      <ul className="card-list">
        {decisions.slice(0, 5).map((d) => (
          <li key={d.id} className="card">
            {d.decision}
          </li>
        ))}
      </ul>
    </div>
  );
}