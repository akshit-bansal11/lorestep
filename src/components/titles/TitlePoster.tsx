import Image from "next/image";
import { POSTER_SLOTS } from "@/constants/titles/titles";
import { cn } from "@/utils/cn";
import { posterRendition } from "@/utils/titles/poster-rendition";

interface TitlePosterProps {
  /** Null renders the placeholder. */
  src: string | null;
  /** Names the poster for a screen reader. Empty marks it decorative (the title sits beside it). */
  alt: string;
  slot: keyof typeof POSTER_SLOTS;
  className?: string;
}

/** A 2:3 poster, or an empty frame of the same size when the title has none or the provider failed. */
export default function TitlePoster({ src, alt, slot, className }: TitlePosterProps) {
  // self-start: a flex row's default stretch would override the aspect ratio.
  const frame = cn(
    "relative block aspect-[2/3] shrink-0 self-start overflow-hidden rounded-control bg-raise",
    className,
  );
  if (src === null) return <span aria-hidden="true" className={frame} />;
  // TMDB and IGDB serve small renditions themselves, so the optimizer adds only a long srcset.
  const rendition = posterRendition(src, slot);
  return (
    <span className={frame}>
      <Image
        alt={alt}
        className="object-cover"
        // A poster already in the browser cache paints at once when a row remounts.
        decoding="sync"
        fill
        sizes={POSTER_SLOTS[slot].sizes}
        src={rendition ?? src}
        unoptimized={rendition !== null}
      />
    </span>
  );
}
