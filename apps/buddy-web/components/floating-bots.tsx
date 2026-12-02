"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import {
  loadDragHintDismissed,
  loadUserHasDraggedBot,
  saveDragHintDismissed,
  saveUserHasDraggedBot,
} from "@/lib/drag-hint-storage";
import {
  clampPosition,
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

  const resetDock = useCallback(() => {
    setPositions(defaultDockPositions());
  }, []);

  const dismissHint = useCallback(() => {
    saveDragHintDismissed();
    setShowDragHint(false);
  }, []);

  const isCenterZone = useCallback((clientX: number, clientY: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const left = w * 0.28;
    const right = w * 0.72;
    const top = h * 0.18;
    const bottom = h * 0.82;
    return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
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
      const next = clampPosition(
        d.originX + dx,
        d.originY + dy,
        BUBBLE_W,
        BUBBLE_H,
      );
      setPositions((prev) => ({ ...prev, [d.id]: next }));
      setDragTargetActive(isCenterZone(e.clientX, e.clientY));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const id = d.id;
    const wasDrag = d.moved;
    const inCenter = isCenterZone(e.clientX, e.clientY);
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

  return (
    <>
      {showDragHint ? (
        <div className="fixed bottom-6 left-4 z-[55] flex max-w-[240px] items-start gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 shadow-lg">
          <DragGlyph className="mt-0.5 shrink-0 text-[#6B7280]" />
          <p className="text-[12px] leading-snug text-[#6B7280]">
            Drag any bot anywhere, or drop in center to chat
          </p>
          <button
            type="button"
            className="shrink-0 rounded p-0.5 text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#111827]"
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
          className="fixed bottom-4 left-4 z-[55] flex h-9 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#6B7280] shadow-md hover:bg-[#F9FAFB]"
          onClick={resetDock}
          aria-label="Reset bot positions"
        >
          <ResetIcon />
          Reset positions
        </button>
      ) : null}
      {FLOATING_BOT_IDS.map((c) => {
        const pos = positions[c];
        const dragging = draggingId === c;
        const bot = coworkerById(c as CoworkerId);
        return (
          <FloatingBubble
            key={c}
            className={`fixed z-[55] flex cursor-grab flex-col items-center gap-1 active:cursor-grabbing ${
              dragging ? "z-[56]" : ""
            }`}
            style={{ left: pos.x, top: pos.y, touchAction: "none" }}
            onPointerDown={(e: React.PointerEvent) => onPointerDown(c, e)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <span
              className={`relative flex h-[52px] w-[52px] items-center justify-center rounded-full border border-[#E5E7EB] bg-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg ${
                dragging ? "scale-105 ring-2 ring-[#E5E7EB]" : ""
              }`}
            >
              <GripDots className="absolute -left-1 top-1/2 -translate-y-1/2 text-[#D1D5DB]" />
              <CoworkerAvatar id={c} size={44} />
            </span>
            <span className="max-w-[72px] truncate rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-[#111827] shadow-sm backdrop-blur-sm">
              {bot.name}
            </span>
          </FloatingBubble>
        );
      })}
    </>
  );
}

function FloatingBubble({
  children,
  className,
  style,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={className} style={style} {...rest}>
      {children}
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
    <div className="pointer-events-none fixed inset-0 z-[25] flex items-center justify-center p-8 pl-28">
      <div className="flex h-[min(52vh,420px)] w-[min(72vw,640px)] items-center justify-center rounded-2xl border-2 border-dashed border-[#D1D5DB] bg-[#FAFAFA]/80">
        <p className="text-[15px] text-[#6B7280]">
          Drop to open <span className="font-semibold text-[#111827]">{botName}</span>
        </p>
      </div>
    </div>
  );
}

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
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 12a9 9 0 0115.5-6.7L21 8M21 3v5h-5M21 12a9 9 0 01-15.5 6.7L3 16M3 21v-5H8" />
    </svg>
  );
}