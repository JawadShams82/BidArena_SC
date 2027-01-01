import Image from "next/image";
import { photoUrl } from "@/lib/players/photo";

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  // Spread, so that a letter made of two parts is not cut in half.
  return picked.map((word) => [...word][0] ?? "").join("").toUpperCase();
}

type PlayerPhotoProps = { name: string; path: string | null; className?: string };

/** A 4:5 photo, or the player's initials when there is none (R1). */
export function PlayerPhoto({ name, path, className = "" }: PlayerPhotoProps) {
  const frame = `relative block aspect-4/5 shrink-0 overflow-hidden rounded-control bg-surface-raised ${className}`;

  if (!path)
    return (
      <span
        role="img"
        aria-label={`${name}, no photo`}
        className={`${frame} type-h2 flex items-center justify-center border border-border text-text-muted`}
      >
        {initials(name)}
      </span>
    );
  return (
    <span className={frame}>
      {/* Already the right size (preparePhoto), so Vercel need not resize it. */}
      <Image
        src={photoUrl(path)}
        alt={name}
        fill
        unoptimized
        className="object-cover"
      />
    </span>
  );
}
