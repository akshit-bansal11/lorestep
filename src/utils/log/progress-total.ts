import type { EntryMetadata } from "@/types/log/entry-metadata";
import type { MediaKind } from "@/types/metadata/metadata";

/** The title's episode count (series, anime) or chapter count (manga), when the metadata has one. */
export function progressTotal(kind: MediaKind, data: EntryMetadata | null): number | null {
  if (data === null) return null;
  const total = kind === "manga" ? data.chapterCount : kind === "game" ? null : data.episodeCount;
  return typeof total === "number" && total > 0 ? total : null;
}
