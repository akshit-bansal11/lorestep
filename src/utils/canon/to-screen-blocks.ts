import { TYPE_LABEL } from "@/constants/canon/screen-type-label";
import type { ScreenEntry, ScreenFranchise, ScreenGroup } from "@/types/canon/screen";
import type { TimelineBit, TimelineBlock, TimelineRow } from "@/types/canon/timeline";
import { kindForScreenType } from "@/utils/canon/screen-kind";

function buildScreenBits(entry: ScreenEntry): TimelineBit[] {
  // Keyed by field, not by text: a film set in the year it came out would
  // otherwise render two identical bits under one key. That case shows once.
  const bits: TimelineBit[] = [];
  if (entry.type !== null) bits.push(["type", TYPE_LABEL[entry.type]]);
  if (entry.year !== null) bits.push(["year", String(entry.year)]);
  if (entry.chronologicalYear !== null && entry.chronologicalYear !== String(entry.year)) {
    bits.push(["chronologicalYear", entry.chronologicalYear]);
  }
  if (entry.seasons !== null) bits.push(["seasons", `${entry.seasons} seasons`]);
  if (entry.episodes !== null) bits.push(["episodes", `${entry.episodes} ep`]);
  if (entry.tag !== null) bits.push(["tag", entry.tag]);
  return bits;
}

function toScreenRow(entry: ScreenEntry): TimelineRow {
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
    bits: buildScreenBits(entry),
    note: entry.note,
    log: {
      title: entry.name,
      year: entry.year,
      ...kindForScreenType(entry.type),
      gameId: null,
    },
  };
}

/** Converts a screen watch-order franchise into generic timeline blocks. */
export function toScreenBlocks(franchise: ScreenFranchise): TimelineBlock[] {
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
      rows: entries.map(toScreenRow),
    };
  });
}
