import type { CoworkerId } from "@buddy/lib/coworkers/definitions";
import type { ReactNode } from "react";

type Props = {
  id: CoworkerId;
  size?: number;
  className?: string;
  alt?: string;
};

type BadgeStyle = {
  from: string;
  to: string;
  glow: string;
};

export const COWORKER_BADGE: Record<CoworkerId, BadgeStyle> = {
  buddy: { from: "#8b5cf6", to: "#3b82f6", glow: "rgba(124, 58, 237, 0.35)" },
  hermes: { from: "#6366f1", to: "#0ea5e9", glow: "rgba(59, 130, 246, 0.35)" },
  athena: { from: "#a855f7", to: "#6366f1", glow: "rgba(139, 92, 246, 0.35)" },
  hercules: { from: "#7c3aed", to: "#c026d3", glow: "rgba(168, 85, 247, 0.35)" },
};

export function coworkerGradient(id: CoworkerId, angle = 135): string {
  const { from, to } = COWORKER_BADGE[id];
  return `linear-gradient(${angle}deg, ${from} 0%, ${to} 100%)`;
}

export function CoworkerAvatar({
  id,
  size = 38,
  className = "",
  alt,
}: Props) {
  const name = alt ?? id.charAt(0).toUpperCase() + id.slice(1);
  const glyph = Math.round(size * 0.6);
  const strokeWidth = size <= 28 ? 2.1 : size >= 56 ? 1.6 : 1.8;

  return (
    <span
      role="img"
      aria-label={name}
      className={`relative inline-flex shrink-0 items-center justify-center text-white ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        background: coworkerGradient(id),
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(0,0,0,0.12), 0 2px 6px -1px ${COWORKER_BADGE[id].glow}`,
      }}
    >
      <svg
        width={glyph}
        height={glyph}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        focusable="false"
      >
        {GLYPHS[id]}
      </svg>
    </span>
  );
}

const GLYPHS: Record<CoworkerId, ReactNode> = {
  buddy: (
    <>
      <path d="M6 4.75h12A2.75 2.75 0 0 1 20.75 7.5v7A2.75 2.75 0 0 1 18 17.25h-5.25L8.5 20.5v-3.25H6A2.75 2.75 0 0 1 3.25 14.5v-7A2.75 2.75 0 0 1 6 4.75Z" />
      <circle cx="9.25" cy="10" r="1.05" fill="currentColor" stroke="none" />
      <circle cx="14.75" cy="10" r="1.05" fill="currentColor" stroke="none" />
      <path d="M9.5 13.1c1.45 1.15 3.55 1.15 5 0" />
    </>
  ),
  hermes: (
    <>
      <rect x="9" y="7" width="12" height="10" rx="2" />
      <path d="m9.6 8.2 5.4 4.1 5.4-4.1" />
      <path d="M7.25 9C5.6 8.7 4.2 7.8 3.2 6.4" />
      <path d="M7.25 12c-1.9.05-3.7-.35-5.1-1.15" />
      <path d="M7.25 15c-1.55.25-3 .05-4.2-.6" />
    </>
  ),
  athena: (
    <>
      <path d="M6 4.5 8.6 7c1-.45 2.15-.7 3.4-.7s2.4.25 3.4.7L18 4.5v9a6 6 0 0 1-12 0v-9Z" />
      <circle cx="9.5" cy="11.25" r="1.9" />
      <circle cx="14.5" cy="11.25" r="1.9" />
      <circle cx="9.5" cy="11.25" r="0.55" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="11.25" r="0.55" fill="currentColor" stroke="none" />
      <path d="m11.1 14.1.9 1.2.9-1.2" />
    </>
  ),
  hercules: (
    <>
      <path d="M12 3 19 5.8v5.4c0 4.4-2.9 8.2-7 9.8-4.1-1.6-7-5.4-7-9.8V5.8L12 3Z" />
      <path
        d="M13 6.9 9.4 12.6h2.9l-.9 4.5 3.7-5.9h-2.9L13 6.9Z"
        fill="currentColor"
        strokeWidth={1}
      />
    </>
  ),
};
