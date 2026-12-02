import { COWORKER_HEX } from "@/lib/coworker-colors";
import type { CoworkerId } from "@buddy/lib/coworkers/definitions";

type Props = {
  id: CoworkerId;
  size?: number;
  className?: string;
};

export function CoworkerAvatar({ id, size = 38, className = "" }: Props) {
  const color = COWORKER_HEX[id];
  const eyeY = size * 0.38;
  const eyeR = size * 0.055;
  const leftEyeX = size * 0.36;
  const rightEyeX = size * 0.64;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={`shrink-0 ${className}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={`grad-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor={color} stopOpacity="0.82" />
        </linearGradient>
      </defs>
      <ellipse
        cx={size / 2}
        cy={size / 2}
        rx={size * 0.46}
        ry={size * 0.44}
        fill={`url(#grad-${id})`}
      />
      <ellipse cx={size / 2} cy={size * 0.62} rx={size * 0.22} ry={size * 0.1} fill="white" fillOpacity="0.25" />
      <circle cx={leftEyeX} cy={eyeY} r={eyeR} fill="#111827" fillOpacity="0.85" />
      <circle cx={rightEyeX} cy={eyeY} r={eyeR} fill="#111827" fillOpacity="0.85" />
      <circle cx={leftEyeX + eyeR * 0.35} cy={eyeY - eyeR * 0.25} r={eyeR * 0.28} fill="white" />
      <circle cx={rightEyeX + eyeR * 0.35} cy={eyeY - eyeR * 0.25} r={eyeR * 0.28} fill="white" />
    </svg>
  );
}