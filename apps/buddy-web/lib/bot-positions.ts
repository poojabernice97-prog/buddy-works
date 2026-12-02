import type { CoworkerId } from "@buddy/lib/coworkers/definitions";

export const BOT_POSITIONS_KEY = "buddy-web-bot-positions-v1";

export type BotPosition = { x: number; y: number };

export type BotPositionsState = Record<CoworkerId, BotPosition>;

const COWORKER_IDS: CoworkerId[] = ["buddy", "hermes", "athena", "hercules"];

export function defaultDockPositions(): BotPositionsState {
  const baseY = typeof window !== "undefined" ? window.innerHeight * 0.22 : 140;
  const step = 88;
  return {
    buddy: { x: 20, y: baseY },
    hermes: { x: 20, y: baseY + step },
    athena: { x: 20, y: baseY + step * 2 },
    hercules: { x: 20, y: baseY + step * 3 },
  };
}

export function loadBotPositions(): BotPositionsState {
  if (typeof window === "undefined") return defaultDockPositions();
  try {
    const raw = localStorage.getItem(BOT_POSITIONS_KEY);
    if (!raw) return defaultDockPositions();
    const parsed = JSON.parse(raw) as Partial<BotPositionsState>;
    const defaults = defaultDockPositions();
    return COWORKER_IDS.reduce((acc, id) => {
      const p = parsed[id];
      acc[id] =
        p && typeof p.x === "number" && typeof p.y === "number"
          ? p
          : defaults[id];
      return acc;
    }, {} as BotPositionsState);
  } catch {
    return defaultDockPositions();
  }
}

export function saveBotPositions(positions: BotPositionsState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(BOT_POSITIONS_KEY, JSON.stringify(positions));
}

export function clampPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  pad = 8,
): BotPosition {
  const maxX = Math.max(pad, window.innerWidth - width - pad);
  const maxY = Math.max(pad, window.innerHeight - height - pad);
  return {
    x: Math.min(Math.max(pad, x), maxX),
    y: Math.min(Math.max(pad, y), maxY),
  };
}

export function positionsMovedFromDefault(
  current: BotPositionsState,
): boolean {
  const defaults = defaultDockPositions();
  return COWORKER_IDS.some(
    (id) =>
      Math.abs(current[id].x - defaults[id].x) > 4 ||
      Math.abs(current[id].y - defaults[id].y) > 4,
  );
}