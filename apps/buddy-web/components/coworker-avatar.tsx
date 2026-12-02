import type { CoworkerId } from "@buddy/lib/coworkers/definitions";

type Props = {
  id: CoworkerId;
  size?: number;
  className?: string;
  alt?: string;
};

export function CoworkerAvatar({
  id,
  size = 38,
  className = "",
  alt,
}: Props) {
  const name = alt ?? id.charAt(0).toUpperCase() + id.slice(1);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E5E7EB] bg-white shadow-sm ${className}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/bots/${id}.webp`}
        alt={name}
        width={size}
        height={size}
        className="h-full w-full object-contain p-1"
        draggable={false}
      />
    </span>
  );
}