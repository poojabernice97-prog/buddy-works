"use client";

import { CoworkerAvatar } from "@/components/coworker-avatar";
import {
  clampPosition,
  defaultDockPositions,
  loadBotPositions,
  positionsMovedFromDefault,
  saveBotPositions,
  type BotPositionsState,
} from "@/lib/bot-positions";
import {
  COWORKERS,
  coworkerById,
  type CoworkerId,
} from "@buddy/lib/coworkers/definitions";
import { useCallback, useEffect, useRef, useState } from "react";

const DRAG_THRESHOLD = 6;
const BUBBLE_W = 52;
const BUBBLE_H = 72;

type Props = {
  onExpand: (id: CoworkerId) => void;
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
  const [draggingId, setDraggingId] = useState<CoworkerId | null>(null);
  const dragRef = useRef<{
    id: CoworkerId;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    saveBotPositions(positions);
  }, [positions]);

  const resetDock = useCallback(() => {
    setPositions(defaultDockPositions());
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

  const onPointerDown = (id: CoworkerId, e: React.PointerEvent) => {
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
      {showReset ? (
        <button
          type="button"
          title="Reset dock"
          className="fixed bottom-4 left-4 z-[35] flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#6B7280] shadow-md hover:bg-[#F9FAFB]"
          onClick={resetDock}
          aria-label="Reset bot dock positions"
        >
          <ResetIcon />
        </button>
      ) : null}
      {COWORKERS.map((c) => {
        const pos = positions[c.id];
        const dragging = draggingId === c.id;
        return (
          <FloatingBubble
            key={c.id}
            className="fixed z-[30] flex flex-col items-center gap-1"
            style={{ left: pos.x, top: pos.y, touchAction: "none" }}
            onPointerDown={(e: React.PointerEvent) => onPointerDown(c.id, e)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <span
              className={`flex h-[52px] w-[52px] items-center justify-center rounded-full border border-[#E5E7EB] bg-white shadow-md transition-shadow hover:shadow-lg ${
                dragging ? "scale-105 ring-2 ring-[#E5E7EB]" : ""
              }`}
            >
              <CoworkerAvatar id={c.id} size={44} />
            </span>
            <span className="max-w-[72px] truncate rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-[#111827] shadow-sm backdrop-blur-sm">
              {c.name}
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
    <div className="pointer-events-none fixed inset-0 z-[25] flex items-center justify-center p-8">
      <div className="flex h-[min(52vh,420px)] w-[min(72vw,640px)] items-center justify-center rounded-2xl border-2 border-dashed border-[#D1D5DB] bg-[#FAFAFA]/80">
        <p className="text-[15px] text-[#6B7280]">
          Drop to chat with <span className="font-semibold text-[#111827]">{botName}</span>
        </p>
      </div>
    </div>
  );
}

function ResetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 12a9 9 0 0115.5-6.7L21 8M21 3v5h-5M21 12a9 9 0 01-15.5 6.7L3 16M3 21v-5H8" />
    </svg>
  );
}