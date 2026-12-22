import TitlePoster from "@/components/titles/TitlePoster";

interface PosterCollageProps {
  /** Up to four poster URLs; the card above passes only the ones it resolved. */
  posters: readonly string[];
}

/** A short overlapping row of posters. Decorative: the card's title and facts say what it is. */
export default function PosterCollage({ posters }: PosterCollageProps) {
  if (posters.length === 0) return null;
  return (
    <span aria-hidden="true" className="flex pb-1 pl-3">
      {posters.map((src) => (
        <TitlePoster
          alt=""
          className="-ml-3 w-14 border-2 border-surface shadow-[var(--tone-cast)]"
          key={src}
          slot="collage"
          src={src}
        />
      ))}
    </span>
  );
}
