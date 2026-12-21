import type { Progress } from "@/types/log/entry";
import type { MediaKind } from "@/types/metadata/metadata";
import { formatProgress } from "@/utils/log/format-progress";

/** The one counter a kind is read by: episodes for series and anime, chapters for manga. */
function mainCount(kind: MediaKind, progress: Progress): number | undefined {
  if (kind === "series" || kind === "anime") return progress.episodes;
  if (kind === "manga") return progress.chapters;
  return undefined;
}

/**
 * "3/12" when the total is known, "3" when it is not, a game's play time as ever, "" when nothing
 * is tracked. Seasons and volumes stay editable in the popover but are not part of the label.
 */
export function formatProgressCount(
  kind: MediaKind,
  progress: Progress,
  total: number | null = null,
): string {
  if (kind === "game") return formatProgress(kind, progress);
  const count = mainCount(kind, progress);
  if (count === undefined) return "";
  return total === null || total <= 0 ? String(count) : `${count}/${total}`;
}
