import { CONTINUITY_LABEL } from "@/constants/canon/continuity-label";
import { TYPE_LABEL } from "@/constants/canon/screen-type-label";
import type { MergedEntry } from "@/types/canon/merged-entry";
import type { ScreenEntry, ScreenFranchise, ScreenGroup } from "@/types/canon/screen";
import type { TimelineBit, TimelineBlock, TimelineRow } from "@/types/canon/timeline";
import type { RowSynopses } from "@/types/titles/title";
import { mergeEpisodeRuns } from "@/utils/canon/merge-episode-runs";
import { kindForScreenType } from "@/utils/canon/screen-kind";
import { rowKey } from "@/utils/titles/synopsis";

export interface ScreenRowOptions {
  /** Tag each row with its continuity, for lists that mix several. */
  label?: boolean;
  /** Row text by `rowKey`, from the server. */
  synopses?: RowSynopses;
}

export function continuityLabel(id: string): string {
  return CONTINUITY_LABEL[id] ?? id;
}

function buildScreenBits(entry: MergedEntry, label: boolean): TimelineBit[] {
  // Keyed by field, not by text: a film set in the year it came out would
  // otherwise render two identical bits under one key. That case shows once.
  const bits: TimelineBit[] = [];
  if (label) bits.push(["continuity", continuityLabel(entry.continuity)]);
  if (entry.type !== null) bits.push(["type", TYPE_LABEL[entry.type]]);
  if (entry.yearText !== null) bits.push(["year", entry.yearText]);
  if (entry.chronologicalYear !== null && entry.chronologicalYear !== entry.yearText) {
    bits.push(["chronologicalYear", entry.chronologicalYear]);
  }
  if (entry.seasons !== null) bits.push(["seasons", `${entry.seasons} seasons`]);
  if (entry.episodes !== null) bits.push(["episodes", `${entry.episodes} ep`]);
  if (entry.tag !== null) bits.push(["tag", entry.tag]);
  return bits;
}

function toScreenRow(entry: MergedEntry, options: ScreenRowOptions): TimelineRow {
  if (entry.kind === "marker") {
    return {
      id: entry.id,
      kind: "marker",
      title: entry.name,
      bits: [],
      synopsis: "",
      log: null,
    };
  }

  return {
    id: entry.id,
    kind: "title",
    title: entry.name,
    bits: buildScreenBits(entry, options.label === true),
    synopsis: options.synopses?.[rowKey(entry.id, entry.absorbed)] ?? "",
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
