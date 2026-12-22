import type { EpisodeSpan, MergedEntry } from "@/types/canon/merged-entry";
import type { ScreenEntry } from "@/types/canon/screen";
import { isUnreleased } from "@/utils/canon/story-year";

/** "Show (Season 2, Ep 1-3)". A named episode, "Invasion! (Arrow) (…)", keeps a "(" in its base. */
const SUFFIX = /^([^(]+) \((?:Season (\d+))?(?:, )?(?:Ep (\d+)(?:[-–](\d+))?)?\)$/;

function toSpan(entry: ScreenEntry): EpisodeSpan | null {
  if (entry.kind !== "title" || entry.type === "movie") return null;
  const [, base, season, first, last] = SUFFIX.exec(entry.name) ?? [];
  if (base === undefined || (season === undefined && first === undefined)) return null;
  const range = entry.episodeRange ?? (first === undefined ? "" : `${first}-${last ?? first}`);
  const [from, to] = range.split(/[-–]/).map((part) => (part === "" ? null : Number(part)));
  return {
    base,
    season: entry.season ?? (season === undefined ? null : Number(season)),
    from: from ?? null,
    to: to ?? from ?? null,
  };
}

/** Whether `next` picks up exactly where `current` stops. */
function follows(current: EpisodeSpan, next: EpisodeSpan, all: readonly EpisodeSpan[]): boolean {
  if (current.base !== next.base) return false;
  if (current.season === next.season) {
    return current.to !== null && next.from === current.to + 1;
  }
  const { season, to } = current;
  if (season === null || next.season !== season + 1) return false;
  if (next.from !== null && next.from !== 1) return false;
  // Later episodes of the current season listed elsewhere mean it is not finished.
  return !all.some(
    (span) =>
      to !== null && span.base === current.base && span.season === season && (span.from ?? 0) > to,
  );
}

function runSuffix(first: EpisodeSpan, last: EpisodeSpan): string {
  if (first.season === null || first.season === last.season) {
    const range = `Ep ${first.from}–${last.to}`;
    return first.season === null ? range : `Season ${first.season}, ${range}`;
  }
  const fromStart = first.from === null || first.from === 1;
  if (fromStart && last.to === null) return `Seasons ${first.season}–${last.season}`;
  const start = `Season ${first.season}${fromStart ? "" : `, Ep ${first.from}`}`;
  const episodes = last.to === 1 ? "Ep 1" : `Ep 1–${last.to}`;
  const end = `Season ${last.season}${last.to === null ? "" : `, ${episodes}`}`;
  return `${start} – ${end}`;
}

function yearRange(parts: readonly ScreenEntry[]): string | null {
  const years = parts.flatMap((part) => (part.year === null ? [] : [part.year]));
  if (years.length === 0) return null;
  const low = Math.min(...years);
  const high = Math.max(...years);
  return low === high ? String(low) : `${low}–${high}`;
}

/** A year in a story-year text as a number, BC and BBY counting down. */
function yearNumber(text: string): number {
  const year = Number(/\d+/.exec(text)?.[0]);
  return /BC|BBY/.test(text) ? -year : year;
}

/**
 * Parts arrive in story order, so the range runs from the first's start to the last's end. Where
 * that end is before the start (time travel), only the first part's text is shown.
 */
function storyRange(parts: readonly ScreenEntry[]): string | null {
  const values = parts.flatMap((part) => part.chronologicalYear ?? []);
  const first = values[0] ?? null;
  if (new Set(values).size <= 1) return first;
  const start = values[0]?.split("–")[0] ?? "";
  const end = values.at(-1)?.split("–").at(-1) ?? "";
  if (start === end) return start;
  // "22–19 BBY" names its era once, at the end.
  const era = /BC|BBY/.exec(start) === null ? (/BC|BBY/.exec(values[0] ?? "")?.[0] ?? "") : "";
  return yearNumber(end) < yearNumber(`${start} ${era}`) ? first : `${start}–${end}`;
}

function toMerged(
  head: ScreenEntry,
  tail: readonly ScreenEntry[],
  name: string | null,
): MergedEntry {
  if (tail.length === 0 || name === null) {
    return { ...head, absorbed: [], yearText: yearRange([head]) };
  }
  const parts = [head, ...tail];
  return {
    ...head,
    name,
    note: parts.every((part) => part.note === head.note) ? head.note : "",
    chronologicalYear: storyRange(parts),
    episodes: parts.reduce<number | null>(
      (sum, part) => (sum === null || part.episodes === null ? null : sum + part.episodes),
      0,
    ),
    absorbed: tail.map((part) => part.id),
    yearText: yearRange(parts),
  };
}

/**
 * Folds adjacent rows of one show into one, where the episodes really follow on. `entries` are the
 * visible rows in order; `all` is the whole list, which shows whether a season carries on later.
 */
export function mergeEpisodeRuns(
  entries: readonly ScreenEntry[],
  all: readonly ScreenEntry[] = entries,
): MergedEntry[] {
  const known = all.flatMap((entry) => toSpan(entry) ?? []);
  const runs: { parts: [ScreenEntry, ...ScreenEntry[]]; spans: EpisodeSpan[] }[] = [];
  for (const entry of entries) {
    const span = toSpan(entry);
    const run = runs.at(-1);
    const previous = run?.spans.at(-1);
    if (
      span !== null &&
      run !== undefined &&
      previous !== undefined &&
      run.parts[0].continuity === entry.continuity &&
      // An unreleased part keeps its own row, so its tag is not hidden.
      isUnreleased(run.parts[0]) === isUnreleased(entry) &&
      follows(previous, span, known)
    ) {
      run.parts.push(entry);
      run.spans.push(span);
    } else {
      runs.push({ parts: [entry], spans: span === null ? [] : [span] });
    }
  }
  return runs.map(({ parts: [head, ...tail], spans }) => {
    const first = spans[0];
    const last = spans.at(-1);
    const name =
      first === undefined || last === undefined
        ? null
        : `${first.base} (${runSuffix(first, last)})`;
    return toMerged(head, tail, name);
  });
}
