import type { ScreenEntry } from "@/types/canon/screen";
import type { RowStories } from "@/types/titles/title";
import { isUnreleased } from "@/utils/canon/story-year";

/** A title without its last bracket: "Daredevil (Season 2, Ep 1-7)" is "Daredevil". */
export function baseTitle(name: string): string {
  return name.replace(/ \([^()]*\)$/, "");
}

function seasonOf(entry: ScreenEntry): number | null {
  const named = /\bSeason (\d+)\b/.exec(entry.name)?.[1];
  return entry.season ?? (named === undefined ? null : Number(named));
}

/**
 * Whether a merged row stands for the whole show as far as it is out: every released season, or
 * every released part of a show that is not numbered by season.
 */
function coversShow(parts: readonly ScreenEntry[], all: readonly ScreenEntry[]): boolean {
  const [first] = parts;
  if (first === undefined || parts.length < 2) return false;
  const released = all.filter(
    (entry) =>
      // A film can share its title with a series.
      entry.type !== "movie" &&
      entry.continuity === first.continuity &&
      baseTitle(entry.name) === baseTitle(first.name) &&
      !isUnreleased(entry),
  );
  const seasons = new Set(parts.map(seasonOf));
  if (seasons.size > 1) return released.every((entry) => seasons.has(seasonOf(entry)));
  const ids = new Set(parts.map((part) => part.id));
  return released.length > 0 && released.every((entry) => ids.has(entry.id));
}

/**
 * The written line for one row. `parts` are the entries the row stands for and `all` the whole
 * list. A row covering a whole show has the `show:` line; any other has its first part's own.
 */
export function rowStory(
  stories: RowStories,
  franchiseId: string,
  parts: readonly ScreenEntry[],
  all: readonly ScreenEntry[],
): string {
  const [first] = parts;
  if (first === undefined) return "";
  const show = stories[`${franchiseId}/show:${baseTitle(first.name)}`];
  if (show !== undefined && coversShow(parts, all)) return show;
  return stories[`${franchiseId}/${first.id}`] ?? "";
}

/** A screen row's identity: its own id plus the parts merged into it. */
export function rowKey(id: string, absorbed: readonly string[] = []): string {
  return [id, ...absorbed].join("+");
}
