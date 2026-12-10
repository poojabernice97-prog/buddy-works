import { FLOATING_BOT_IDS, type FloatingBotId } from "@/lib/floating-bot-ids";
import {
  BOT_RAIL_WIDTH_PX,
  getBotRailLayout,
  isBotRailHorizontal,
} from "@/lib/bot-rail";

export const BOT_POSITIONS_KEY = "buddy-web-bot-positions-v3";

export type BotPosition = { x: number; y: number };

export type BotPositionsState = Record<FloatingBotId, BotPosition>;

const BUBBLE_W = 52;
const BUBBLE_H = 88;

export function defaultDockPositions(): BotPositionsState {
  const layout = getBotRailLayout();
  const x = Math.max(6, Math.round((layout.w - BUBBLE_W) / 2));
  if (layout.horizontal) {
    const step = 80;
    const total = FLOATING_BOT_IDS.length * step;
    const startX = Math.max(8, Math.round((layout.w - total) / 2));
    return {
      hermes: { x: startX, y: 8 },
      athena: { x: startX + step, y: 8 },
      hercules: { x: startX + step * 2, y: 8 },
    };
  }
  const baseY = Math.max(72, Math.round(layout.h * 0.18));
  const step = 88;
  return {
    hermes: { x, y: baseY },
    athena: { x, y: baseY + step },
    hercules: { x, y: baseY + step * 2 },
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

function normalizeLoadedPositions(
  partial: Partial<BotPositionsState>,
): BotPositionsState {
  const defaults = defaultDockPositions();
  const merged = FLOATING_BOT_IDS.reduce((acc, id) => {
    const p = partial[id];
    acc[id] =
      p && typeof p.x === "number" && typeof p.y === "number"
        ? p
        : defaults[id];
    return acc;
  }, {} as BotPositionsState);

  const layout = getBotRailLayout();
  const looksLikeViewportCoords = FLOATING_BOT_IDS.some((id) => {
    const p = merged[id];
    // A coordinate past the rail belongs to the other orientation (side rail vs bottom bar).
    if (layout.horizontal) return p.y > layout.h || p.x > layout.w;
    return p.x > layout.w || p.y > layout.h;
  });
  if (looksLikeViewportCoords) {
    return defaults;
  }

  return FLOATING_BOT_IDS.reduce((acc, id) => {
    acc[id] = clampPositionInRail(
      merged[id].x,
      merged[id].y,
      BUBBLE_W,
      BUBBLE_H,
    );
    return acc;
  }, {} as BotPositionsState);
}

export function loadBotPositions(): BotPositionsState {
  if (typeof window === "undefined") return defaultDockPositions();
  try {
    let raw = localStorage.getItem(BOT_POSITIONS_KEY);
    if (!raw) {
      raw = localStorage.getItem("buddy-web-bot-positions-v2");
    }
    if (!raw) {
      raw = localStorage.getItem("buddy-web-bot-positions-v1");
    }
    if (!raw) return defaultDockPositions();
    const direct = JSON.parse(raw) as Partial<BotPositionsState>;
    if (direct.hermes && direct.athena && direct.hercules) {
      const normalized = normalizeLoadedPositions(direct);
      saveBotPositions(normalized);
      return normalized;
    }
    const migrated = migrateLegacyPositions(raw);
    if (migrated) {
      const normalized = normalizeLoadedPositions(migrated);
      saveBotPositions(normalized);
      return normalized;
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

export function clampPositionInRail(
  x: number,
  y: number,
  width: number,
  height: number,
  pad = 6,
): BotPosition {
  const layout = getBotRailLayout();
  const maxX = Math.max(pad, layout.w - width - pad);
  const maxY = Math.max(pad, layout.h - height - pad);
  return {
    x: Math.min(Math.max(pad, x), maxX),
    y: Math.min(Math.max(pad, y), maxY),
  };
}

/** @deprecated Use clampPositionInRail — kept for tests importing the old name. */
export function clampPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  pad = 8,
): BotPosition {
  void pad;
  return clampPositionInRail(x, y, width, height);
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

export function isContentAreaCenterZone(
  clientX: number,
  clientY: number,
  viewportWidth: number,
  viewportHeight: number,
): boolean {
  const horizontal = isBotRailHorizontal(viewportWidth);
  const layout = getBotRailLayout(viewportWidth, viewportHeight);
  const contentLeft = horizontal ? 0 : BOT_RAIL_WIDTH_PX;
  const contentTop = 0;
  const contentBottom = horizontal ? viewportHeight - layout.h : viewportHeight;
  const contentW = viewportWidth - contentLeft;
  const contentH = contentBottom - contentTop;
  const left = contentLeft + contentW * 0.22;
  const right = contentLeft + contentW * 0.78;
  const top = contentTop + contentH * 0.15;
  const bottom = contentTop + contentH * 0.85;
  return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
}

export function contentAreaCenterZone(clientX: number, clientY: number): boolean {
  if (typeof window === "undefined") return false;
  return isContentAreaCenterZone(
    clientX,
    clientY,
    window.innerWidth,
    window.innerHeight,
  );
}