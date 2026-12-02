import { FLOATING_BOT_IDS, type FloatingBotId } from "@/lib/floating-bot-ids";

export const BOT_POSITIONS_KEY = "buddy-web-bot-positions-v2";

export type BotPosition = { x: number; y: number };

export type BotPositionsState = Record<FloatingBotId, BotPosition>;

export function defaultDockPositions(): BotPositionsState {
  const baseY = typeof window !== "undefined" ? window.innerHeight * 0.22 : 140;
  const step = 88;
  return {
    hermes: { x: 20, y: baseY },
    athena: { x: 20, y: baseY + step },
    hercules: { x: 20, y: baseY + step * 2 },
  };
}

function migrateLegacyPositions(raw: string): BotPositionsState | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, BotPosition>;
    if (parsed.hermes || parsed.athena || parsed.hercules) {
      const defaults = defaultDockPositions();
      return FLOATING_BOT_IDS.reduce((acc, id) => {
        const p = parsed[id];
        acc[id] =
          p && typeof p.x === "number" && typeof p.y === "number"
            ? p
            : defaults[id];
        return acc;
      }, {} as BotPositionsState);
    }
    if (parsed.buddy) {
      const defaults = defaultDockPositions();
      return {
        hermes: parsed.hermes ?? parsed.buddy ?? defaults.hermes,
        athena: parsed.athena ?? defaults.athena,
        hercules: parsed.hercules ?? defaults.hercules,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function loadBotPositions(): BotPositionsState {
  if (typeof window === "undefined") return defaultDockPositions();
  try {
    let raw = localStorage.getItem(BOT_POSITIONS_KEY);
    if (!raw) {
      raw = localStorage.getItem("buddy-web-bot-positions-v1");
    }
    if (!raw) return defaultDockPositions();
    const direct = JSON.parse(raw) as Partial<BotPositionsState>;
    const defaults = defaultDockPositions();
    if (direct.hermes && direct.athena && direct.hercules) {
      return FLOATING_BOT_IDS.reduce((acc, id) => {
        const p = direct[id];
        acc[id] =
          p && typeof p.x === "number" && typeof p.y === "number"
            ? p
            : defaults[id];
        return acc;
      }, {} as BotPositionsState);
    }
    const migrated = migrateLegacyPositions(raw);
    if (migrated) {
      saveBotPositions(migrated);
      return migrated;
    }
    return defaultDockPositions();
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
  return FLOATING_BOT_IDS.some(
    (id) =>
      Math.abs(current[id].x - defaults[id].x) > 4 ||
      Math.abs(current[id].y - defaults[id].y) > 4,
  );
}