/** Fixed left bot rail width (desktop). */
export const BOT_RAIL_WIDTH_PX = 120;

/** Bottom bar height when the rail collapses on small screens. */
export const BOT_RAIL_MOBILE_HEIGHT_PX = 104;

export const BOT_RAIL_MD_BREAKPOINT_PX = 768;

export type BotRailLayout = {
  /** Rail is a bottom bar (mobile) vs left column (desktop). */
  horizontal: boolean;
  w: number;
  h: number;
};

export function isBotRailHorizontal(
  viewportWidth = typeof window !== "undefined" ? window.innerWidth : BOT_RAIL_MD_BREAKPOINT_PX,
): boolean {
  return viewportWidth < BOT_RAIL_MD_BREAKPOINT_PX;
}

export function getBotRailLayout(
  viewportWidth = typeof window !== "undefined" ? window.innerWidth : BOT_RAIL_MD_BREAKPOINT_PX,
  viewportHeight = typeof window !== "undefined" ? window.innerHeight : 800,
): BotRailLayout {
  if (isBotRailHorizontal(viewportWidth)) {
    return {
      horizontal: true,
      w: viewportWidth,
      h: BOT_RAIL_MOBILE_HEIGHT_PX,
    };
  }
  return {
    horizontal: false,
    w: BOT_RAIL_WIDTH_PX,
    h: viewportHeight,
  };
}

/** Main app content inset classes (header + main stay clear of the rail). */
export const CONTENT_RAIL_OFFSET_CLASS =
  "pb-[var(--bot-rail-mobile-height)] md:pb-0 md:pl-[var(--bot-rail-width)]";