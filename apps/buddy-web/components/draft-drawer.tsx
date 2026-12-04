"use client";

import {
  encodeMailto,
  type EmailDraft,
  type MeetingDraft,
  type MessageDraft,
  type SlackDraft,
} from "@/lib/actions/drafts";
import { markItemDone, markItemDrafted } from "@/lib/actions/action-state";
import type { ChatMessage } from "@/lib/thread-storage";
import { useEffect, useState } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  draft: MessageDraft | null;
  itemId?: string;
  onImproveWithBuddy?: (body: string) => Promise<string | null>;
};

export function DraftDrawer({
  open,
  onClose,
  draft: initialDraft,
  itemId,
  onImproveWithBuddy,
}: Props) {
  const [draft, setDraft] = useState<MessageDraft | null>(initialDraft);
  const [improving, setImproving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(initialDraft);
    if (initialDraft && itemId) markItemDrafted(itemId);
  }, [initialDraft, itemId]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  if (!open || !draft) return null;

  async function improve() {
    if (!onImproveWithBuddy || !draft || draft.kind === "meeting") return;
    const body = draft.body;
    setImproving(true);
    setError(null);
    try {
      const next = await onImproveWithBuddy(body);
      if (next) {
        setDraft((d) => {
          if (!d) return d;
          if (d.kind === "email") return { ...d, body: next };
          if (d.kind === "slack") return { ...d, body: next };
          return d;
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setImproving(false);
    }
  }

  function copyText(text: string) {
    void navigator.clipboard.writeText(text);
    setToast("Copied to clipboard");
  }

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/20" role="presentation">
      <button
        type="button"
        className="min-w-0 flex-1"
        aria-label="Close draft"
        onClick={onClose}
      />
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-[#E5E7EB] bg-white shadow-xl"
        role="dialog"
        aria-label="Message draft"
      >
        <header className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <h2 className="text-[17px] font-semibold text-[#111827]">Message draft</h2>
          <button
            type="button"
            className="rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-[13px] hover:bg-[#F9FAFB]"
            onClick={onClose}
          >
            Close
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {draft.kind === "email" ? (
            <EmailFields draft={draft} onChange={setDraft} />
          ) : draft.kind === "slack" ? (
            <SlackFields draft={draft} onChange={setDraft} />
          ) : (
            <MeetingFields draft={draft} onChange={setDraft} />
          )}
          {error ? (
            <p className="mt-3 text-[13px] text-[#B91C1C]">{error}</p>
          ) : null}
        </div>
        <footer className="flex flex-wrap gap-2 border-t border-[#E5E7EB] px-5 py-4">
          {draft.kind === "email" ? (
            <>
              <a
                href={encodeMailto(draft)}
                className="rounded-lg bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#27272A]"
              >
                Open in email app
              </a>
              <button
                type="button"
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-[13px]"
                onClick={() =>
                  copyText(`To: ${draft.to}\nSubject: ${draft.subject}\n\n${draft.body}`)
                }
              >
                Copy
              </button>
            </>
          ) : draft.kind === "slack" ? (
            <>
              <button
                type="button"
                className="rounded-lg bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white"
                onClick={() => copyText(draft.body)}
              >
                Copy message
              </button>
              <a
                href="slack://open"
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-[13px]"
                onClick={(e) => {
                  const fallback = "https://app.slack.com";
                  window.setTimeout(() => {
                    if (document.visibilityState === "visible") {
                      window.open(fallback, "_blank", "noopener,noreferrer");
                    }
                  }, 500);
                  void e;
                }}
              >
                Open Slack
              </a>
            </>
          ) : (
            <button
              type="button"
              className="rounded-lg bg-[#18181B] px-4 py-2 text-[13px] font-medium text-white"
              onClick={() =>
                copyText(
                  `${draft.title}\nAttendees: ${draft.attendees}\n\n${draft.agenda}`,
                )
              }
            >
              Copy
            </button>
          )}
          {onImproveWithBuddy && draft.kind !== "meeting" ? (
            <button
              type="button"
              disabled={improving}
              className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-[13px] disabled:opacity-40"
              onClick={() => void improve()}
            >
              {improving ? "Improving…" : "Improve with Buddy"}
            </button>
          ) : null}
          {itemId ? (
            <button
              type="button"
              className="ml-auto rounded-lg border border-[#E5E7EB] px-4 py-2 text-[13px]"
              onClick={() => {
                markItemDone(itemId);
                onClose();
              }}
            >
              Mark done
            </button>
          ) : null}
        </footer>
        {toast ? (
          <p className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 rounded-full bg-[#18181B] px-3 py-1.5 text-[12px] text-white">
            {toast}
          </p>
        ) : null}
      </aside>
    </div>
  );
}

function EmailFields({
  draft,
  onChange,
}: {
  draft: EmailDraft;
  onChange: (d: MessageDraft) => void;
}) {
  return (
    <div className="space-y-3 text-[13px]">
      <label className="block">
        <span className="text-[#6B7280]">To</span>
        <input
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
          value={draft.to}
          onChange={(e) => onChange({ ...draft, to: e.target.value })}
        />
      </label>
      <label className="block">
        <span className="text-[#6B7280]">Subject</span>
        <input
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
          value={draft.subject}
          onChange={(e) => onChange({ ...draft, subject: e.target.value })}
        />
      </label>
      <label className="block">
        <span className="text-[#6B7280]">Body</span>
        <textarea
          rows={12}
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
          value={draft.body}
          onChange={(e) => onChange({ ...draft, body: e.target.value })}
        />
      </label>
    </div>
  );
}

function SlackFields({
  draft,
  onChange,
}: {
  draft: SlackDraft;
  onChange: (d: MessageDraft) => void;
}) {
  return (
    <div className="space-y-3 text-[13px]">
      <label className="block">
        <span className="text-[#6B7280]">Recipient</span>
        <input
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
          value={draft.recipient}
          onChange={(e) => onChange({ ...draft, recipient: e.target.value })}
        />
      </label>
      <label className="block">
        <span className="text-[#6B7280]">Message</span>
        <textarea
          rows={12}
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
          value={draft.body}
          onChange={(e) => onChange({ ...draft, body: e.target.value })}
        />
      </label>
    </div>
  );
}

function MeetingFields({
  draft,
  onChange,
}: {
  draft: MeetingDraft;
  onChange: (d: MessageDraft) => void;
}) {
  return (
    <div className="space-y-3 text-[13px]">
      <label className="block">
        <span className="text-[#6B7280]">Title</span>
        <input
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
          value={draft.title}
          onChange={(e) => onChange({ ...draft, title: e.target.value })}
        />
      </label>
      <label className="block">
        <span className="text-[#6B7280]">Attendees</span>
        <input
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
          value={draft.attendees}
          onChange={(e) => onChange({ ...draft, attendees: e.target.value })}
        />
      </label>
      <label className="block">
        <span className="text-[#6B7280]">Agenda</span>
        <textarea
          rows={12}
          className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2"
          value={draft.agenda}
          onChange={(e) => onChange({ ...draft, agenda: e.target.value })}
        />
      </label>
    </div>
  );
}

export async function improveDraftViaChat(
  body: string,
  pushback: "gentle" | "standard" | "tough" = "standard",
): Promise<string> {
  const messages: ChatMessage[] = [
    {
      role: "user",
      content: `Polish this professional draft. Keep it short. Return only the revised message body:\n\n${body}`,
    },
  ];
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, pushbackLevel: pushback, coworkerId: "buddy" }),
  });
  const data = (await res.json()) as { message?: ChatMessage; error?: string };
  if (!res.ok) throw new Error(data.error ?? res.statusText);
  return data.message?.content ?? body;
}