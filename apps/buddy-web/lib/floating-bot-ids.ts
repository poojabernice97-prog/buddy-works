import type { CoworkerId } from "@buddy/lib/coworkers/definitions";

/** Bots shown as draggable floating bubbles on the left (Buddy is main canvas only). */
export const FLOATING_BOT_IDS = ["hermes", "athena", "hercules"] as const;

export type FloatingBotId = (typeof FLOATING_BOT_IDS)[number];

export function isFloatingBotId(id: CoworkerId): id is FloatingBotId {
  return (FLOATING_BOT_IDS as readonly CoworkerId[]).includes(id);
}