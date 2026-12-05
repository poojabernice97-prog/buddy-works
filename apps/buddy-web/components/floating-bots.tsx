"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import {
  loadDragHintDismissed,
  loadUserHasDraggedBot,
  saveDragHintDismissed,
  saveUserHasDraggedBot,
} from "@/lib/drag-hint-storage";
import {
  BOT_RAIL_MOBILE_HEIGHT_PX,
  BOT_RAIL_WIDTH_PX,
  isBotRailHorizontal,
} from "@/lib/bot-rail";
import {
  clampPositionInRail,
  contentAreaCenterZone,
  defaultDockPositions,
  loadBotPositions,
  positionsMovedFromDefault,
  saveBotPositions,
  type BotPositionsState,
} from "@/lib/bot-positions";
import { FLOATING_BOT_IDS } from "@/lib/floating-bot-ids";
import {
  coworkerById,
  type CoworkerId,
} from "@buddy/lib/coworkers/definitions";
import type { FloatingBotId } from "@/lib/floating-bot-ids";
import { useCallback, useEffect, useRef, useState } from "react";

const DRAG_THRESHOLD = 6;
const BUBBLE_W = 52;
const BUBBLE_H = 88;

type Props = {
  onExpand: (id: FloatingBotId) => void;
  dragTargetActive: boolean;
  setDragTargetActive: (v: boolean) => void;
  setDraggingBotName: (name: string | null) => void;
};

export function FloatingBots({
  onExpand,
  setDragTargetActive,
  setDraggingBotName,
}: Props) {
  const [positions, setPositions] = useState<BotPositionsState>(() =>
    loadBotPositions(),
  );
  const [draggingId, setDraggingId] = useState<FloatingBotId | null>(null);
  const [showDragHint, setShowDragHint] = useState(false);
  const [horizontal, setHorizontal] = useState(false);
  const dragRef = useRef<{
    id: FloatingBotId;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    saveBotPositions(positions);
  }, [positions]);

  useEffect(() => {
    if (loadDragHintDismissed() || loadUserHasDraggedBot()) {
      setShowDragHint(false);
    } else {
      setShowDragHint(true);
    }
  }, []);

  useEffect(() => {
    const onResize = () => {
      setHorizontal(isBotRailHorizontal());
      setPositions((prev) => {
        const next = { ...prev };
        for (const id of FLOATING_BOT_IDS) {
          next[id] = clampPositionInRail(
            prev[id].x,
            prev[id].y,
            BUBBLE_W,
            BUBBLE_H,
          );
        }
        return next;
      });
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const resetDock = useCallback(() => {
    setPositions(defaultDockPositions());
  }, []);

  const dismissHint = useCallback(() => {
    saveDragHintDismissed();
    setShowDragHint(false);
  }, []);

  const onPointerDown = (id: FloatingBotId, e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const pos = positions[id];
    dragRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
    setDraggingId(id);
    setDraggingBotName(coworkerById(id).name);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
      d.moved = true;
      saveUserHasDraggedBot();
      setShowDragHint(false);
    }
    if (d.moved) {
      const next = clampPositionInRail(
        d.originX + dx,
        d.originY + dy,
        BUBBLE_W,
        BUBBLE_H,
      );
      setPositions((prev) => ({ ...prev, [d.id]: next }));
      setDragTargetActive(contentAreaCenterZone(e.clientX, e.clientY));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const id = d.id;
    const wasDrag = d.moved;
    const inCenter = contentAreaCenterZone(e.clientX, e.clientY);
    dragRef.current = null;
    setDraggingId(null);
    setDragTargetActive(false);
    setDraggingBotName(null);
    if (wasDrag && inCenter) {
      onExpand(id);
    } else if (!wasDrag) {
      onExpand(id);
    }
  };

  const showReset = positionsMovedFromDefault(positions);

  const railClass = horizontal
    ? "fixed bottom-0 left-0 right-0 z-[55] h-[var(--bot-rail-mobile-height)] border-t"
    : "fixed inset-y-0 left-0 z-[55] w-[var(--bot-rail-width)] border-r";

  return (
    <div
      className={`bot-rail-panel ${railClass}`}
      aria-label="Sub-agents"
    >
      {showDragHint ? (
        <div
          className={`absolute z-[2] flex max-w-[220px] items-start gap-2 rounded-xl border border-[var(--border-accent)] bg-white/95 px-3 py-2 shadow-lg ${
            horizontal ? "bottom-[calc(100%+8px)] left-3" : "bottom-6 left-2 right-2"
          }`}
        >
          <DragGlyph className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
          <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
            Drag a sub-agent in this rail, or drop in the center to chat
          </p>
          <button
            type="button"
            className="shrink-0 rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--color-primary-soft)]"
            aria-label="Dismiss hint"
            onClick={dismissHint}
          >
            ×
          </button>
        </div>
      ) : null}
      {showReset ? (
        <button
          type="button"
          title="Reset positions"
          className={`absolute z-[2] flex h-8 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white/90 px-2.5 text-[11px] font-medium text-[var(--text-secondary)] shadow-sm hover:bg-white ${
            horizontal ? "right-3 top-2" : "bottom-4 left-1/2 -translate-x-1/2"
          }`}
          onClick={resetDock}
          aria-label="Reset sub-agent positions"
        >
          <ResetIcon />
          Reset
        </button>
      ) : null}
      <div className="relative h-full w-full">
        {FLOATING_BOT_IDS.map((c) => {
          const pos = positions[c];
          const dragging = draggingId === c;
          const bot = coworkerById(c as CoworkerId);
          return (
            <div
              key={c}
              className={`absolute flex cursor-grab flex-col items-center gap-1 active:cursor-grabbing ${
                dragging ? "z-[3]" : "z-[1]"
              }`}
              style={{
                left: pos.x,
                top: pos.y,
                width: BUBBLE_W,
                touchAction: "none",
              }}
              onPointerDown={(e) => onPointerDown(c, e)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <span
                className={`relative flex h-[52px] w-[52px] items-center justify-center rounded-full border border-[var(--border-accent)] bg-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg ${
                  dragging ? "scale-105 ring-2 ring-[var(--color-primary)]/40" : ""
                }`}
              >
                <GripDots className="absolute -left-1 top-1/2 -translate-y-1/2 text-[#D1D5DB]" />
                <CoworkerAvatar id={c} size={44} />
              </span>
              <span className="max-w-[72px] truncate rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-medium text-[var(--text-primary)] shadow-sm">
                {bot.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WorkspaceDropTarget({
  active,
  botName,
}: {
  active: boolean;
  botName: string | null;
}) {
  if (!active || !botName) return null;
  return (
    <div
      className="pointer-events-none fixed inset-0 z-[25] flex items-center justify-center p-8 pb-[var(--bot-rail-mobile-height)] md:pb-8 md:pl-[var(--bot-rail-width)]"
    >
      <div className="flex h-[min(52vh,420px)] w-[min(72vw,640px)] items-center justify-center rounded-2xl border-2 border-dashed border-[var(--color-primary)]/35 bg-white/80 backdrop-blur-sm">
        <p className="text-[15px] text-[var(--text-secondary)]">
          Drop to open sub-agent{" "}
          <span className="font-semibold text-[var(--text-primary)]">{botName}</span>
        </p>
      </div>
    </div>
  );
}

export { BOT_RAIL_WIDTH_PX, BOT_RAIL_MOBILE_HEIGHT_PX };

function GripDots({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="6"
      height="14"
      viewBox="0 0 6 14"
      fill="currentColor"
      aria-hidden
    >
      <circle cx="1.5" cy="2" r="1" />
      <circle cx="4.5" cy="2" r="1" />
      <circle cx="1.5" cy="7" r="1" />
      <circle cx="4.5" cy="7" r="1" />
      <circle cx="1.5" cy="12" r="1" />
      <circle cx="4.5" cy="12" r="1" />
    </svg>
  );
}

function DragGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 12a9 9 0 0115.5-6.7L21 8M21 3v5h-5M21 12a9 9 0 01-15.5 6.7L3 16M3 21v-5H8" />
    </svg>
  );
}