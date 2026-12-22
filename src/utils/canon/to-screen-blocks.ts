import { CONTINUITY_LABEL } from "@/constants/canon/continuity-label";
import { SCREEN_ERAS } from "@/constants/canon/screen-eras";
import { TYPE_LABEL } from "@/constants/canon/screen-type-label";
import { TAG_LABEL } from "@/constants/canon/tag-label";
import type { MergedEntry } from "@/types/canon/merged-entry";
import type { ScreenEntry, ScreenFranchise, ScreenGroup } from "@/types/canon/screen";
import type { TimelineBit, TimelineBlock, TimelineRow } from "@/types/canon/timeline";
import type { RowStories } from "@/types/titles/title";
import { mergeEpisodeRuns } from "@/utils/canon/merge-episode-runs";
import { rowKey } from "@/utils/canon/row-story";
import { kindForScreenType } from "@/utils/canon/screen-kind";
import { isUnreleased, setIn } from "@/utils/canon/story-year";

export interface ScreenRowOptions {
  /** Tag each row with its continuity, for lists that mix several. */
  label?: boolean;
  /** Written lines by `rowKey`, from the server. */
  stories?: RowStories;
}

export function continuityLabel(id: string): string {
  return CONTINUITY_LABEL[id] ?? id;
}

/** The tag as a row shows it: none when it only says the continuity again ("abc" under ABC). */
function tagLabel(tag: string, continuity: string): string | undefined {
  const lower = tag.toLowerCase();
  const repeats = lower === continuity || lower === continuityLabel(continuity).toLowerCase();
  return repeats ? undefined : TAG_LABEL[tag];
}

/** The official phase or chapter of an entry, if its studio announced one. */
function eraTitle(entry: MergedEntry): string | undefined {
  return SCREEN_ERAS.find((set) => set.continuity === entry.continuity)?.eras.find((era) =>
    era.entryIds.includes(entry.id),
  )?.title;
}

function buildScreenBits(entry: MergedEntry, label: boolean): TimelineBit[] {
  // Keyed by field, not by text: a film set in the year it came out would
  // otherwise render two identical bits under one key. That case shows once.
  const bits: TimelineBit[] = [];
  if (label) bits.push(["continuity", continuityLabel(entry.continuity)]);
  const era = eraTitle(entry);
  if (era !== undefined) bits.push(["era", era]);
  if (entry.type !== null) bits.push(["type", TYPE_LABEL[entry.type]]);
  const released = isUnreleased(entry) ? "Due" : "Released";
  if (entry.yearText !== null) bits.push(["year", `${released} ${entry.yearText}`]);
  if (entry.chronologicalYear !== null && entry.chronologicalYear !== entry.yearText) {
    bits.push(["chronologicalYear", setIn(entry.chronologicalYear)]);
  }
  if (entry.seasons !== null) bits.push(["seasons", `${entry.seasons} seasons`]);
  if (entry.episodes !== null) bits.push(["episodes", `${entry.episodes} ep`]);
  const tag = entry.tag === null ? undefined : tagLabel(entry.tag, entry.continuity);
  if (tag !== undefined) bits.push(["tag", tag]);
  return bits;
}

function toScreenRow(entry: MergedEntry, options: ScreenRowOptions): TimelineRow {
  if (entry.kind === "marker") {
    return {
      id: entry.id,
      kind: "marker",
      title: entry.name,
      bits: [],
      note: "",
      log: null,
    };
  }

  return {
    id: entry.id,
    kind: "title",
    title: entry.name,
    bits: buildScreenBits(entry, options.label === true),
    note: options.stories?.[rowKey(entry.id, entry.absorbed)] ?? "",
    noteOnly: true,
    anchors: entry.absorbed,
    log: {
      title: entry.name,
      year: entry.year,
      ...kindForScreenType(entry.type),
      gameId: null,
    },
  };
}

/** Rows for a plain run of entries, already in the order to show them. `all` as in merging. */
export function toScreenRows(
  entries: readonly ScreenEntry[],
  options: ScreenRowOptions = {},
  all: readonly ScreenEntry[] = entries,
): TimelineRow[] {
  return mergeEpisodeRuns(entries, all).map((entry) => toScreenRow(entry, options));
}

/** Converts a screen watch-order franchise into generic timeline blocks. */
export function toScreenBlocks(
  franchise: ScreenFranchise,
  options: ScreenRowOptions = {},
): TimelineBlock[] {
  const ordered = [...franchise.entries].sort((left, right) => left.order - right.order);

  // Ungrouped chronologies (the MCU watch order is one flat run) get a single
  // nameless block rather than a special-cased branch further down.
  const grouped: { group: ScreenGroup | null; entries: ScreenEntry[] }[] = [];
  for (const entry of ordered) {
    const group = franchise.groups.find((item) => item.id === entry.group) ?? null;
    const last = grouped.at(-1);
    if (last !== undefined && last.group?.id === group?.id) last.entries.push(entry);
    else grouped.push({ group, entries: [entry] });
  }

  return grouped.map(({ group, entries }) => {
    const side = group?.side === true;
    return {
      id: group?.id ?? "ungrouped",
      title: group?.name ?? null,
      blurb: group?.blurb ?? "",
      collapsed: side,
      restart: side,
      rows: toScreenRows(entries, options, franchise.entries),
    };
  });
}
