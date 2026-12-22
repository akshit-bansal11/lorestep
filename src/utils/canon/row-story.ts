import type { ScreenEntry } from "@/types/canon/screen";
import type { RowStories } from "@/types/titles/title";

/** A title without its last bracket: "Daredevil (Season 2, Ep 1-7)" is "Daredevil". */
export function baseTitle(name: string): string {
  return name.replace(/ \([^()]*\)$/, "");
}

function seasonOf(entry: ScreenEntry): number | null {
  const named = /\bSeason (\d+)\b/.exec(entry.name)?.[1];
  return entry.season ?? (named === undefined ? null : Number(named));
}

/**
 * The written line for one row. `parts` are the entries the row stands for and `all` the whole
 * list. A row across seasons has its own `show:` line; parts of one split season share a line.
 */
export function rowStory(
  stories: RowStories,
  franchiseId: string,
  parts: readonly ScreenEntry[],
  all: readonly ScreenEntry[],
): string {
  const [first] = parts;
  if (first === undefined) return "";
  const base = baseTitle(first.name);
  const season = seasonOf(first);
  if (parts.some((part) => seasonOf(part) !== season)) {
    return stories[`${franchiseId}/show:${base}`] ?? "";
  }
  // Films and whole shows stand alone; parts name a season or an episode range.
  const split =
    season === null && !/\(Ep /.test(first.name)
      ? [...parts]
      : all
          .filter((entry) => baseTitle(entry.name) === base && seasonOf(entry) === season)
          .sort((left, right) => left.order - right.order);
  if (!parts.some((part) => part.id === split[0]?.id)) return "";
  const found = split.find((entry) => stories[`${franchiseId}/${entry.id}`]);
  return found === undefined ? "" : (stories[`${franchiseId}/${found.id}`] ?? "");
}

/** A screen row's identity: its own id plus the parts merged into it. */
export function rowKey(id: string, absorbed: readonly string[] = []): string {
  return [id, ...absorbed].join("+");
}
