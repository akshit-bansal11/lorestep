import { monogram } from "@/lib/library/monogram";
import type { CoverPlaceholderProps } from "@/types/library/art";

/** The designed text cover for a game with no art. Decorative: the caption names the game. */
export default function CoverPlaceholder({ title }: CoverPlaceholderProps) {
  return (
    <span className="cover-placeholder" aria-hidden="true">
      <span className="cover-monogram">{monogram(title)}</span>
      <span className="cover-placeholder-title">{title}</span>
    </span>
  );
}
