import Image from "next/image";
import { cn } from "@/utils/cn";

interface TitlePosterProps {
  /** Null renders the placeholder. */
  src: string | null;
  /** Names the poster for a screen reader. Empty marks it decorative (the title sits beside it). */
  alt: string;
  sizes: string;
  className?: string;
}

/** A 2:3 poster, or an empty frame of the same size when the title has none or the provider failed. */
export default function TitlePoster({ src, alt, sizes, className }: TitlePosterProps) {
  const frame = cn(
    "relative block aspect-[2/3] shrink-0 overflow-hidden rounded-control bg-raise",
    className,
  );
  if (src === null) return <span aria-hidden="true" className={frame} />;
  return (
    <span className={frame}>
      <Image alt={alt} className="object-cover" fill sizes={sizes} src={src} />
    </span>
  );
}
