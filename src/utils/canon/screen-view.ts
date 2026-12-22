import { SCREEN_ERAS } from "@/constants/canon/screen-eras";
import type { ScreenEntry, ScreenFranchise } from "@/types/canon/screen";
import type { ScreenChip, ScreenGroupingKind } from "@/types/canon/screen-view";
import type { TimelineBlock } from "@/types/canon/timeline";
import type { RowStories } from "@/types/titles/title";
import { FOLD_BEFORE, isUnreleased, sortYear } from "@/utils/canon/story-year";
import {
  continuityLabel,
  type ScreenRowOptions,
  toScreenBlocks,
  toScreenRows,
} from "@/utils/canon/to-screen-blocks";

/** The chip with this id, else the first (the default). */
export function resolveChip(chips: readonly ScreenChip[], id: string | null): ScreenChip {
  const [first] = chips;
  if (first === undefined) throw new Error("A franchise with chips needs at least one chip.");
  return chips.find((chip) => chip.id === id) ?? first;
}

/** The entries a chip shows, in story order. */
export function chipEntries(entries: readonly ScreenEntry[], chip: ScreenChip): ScreenEntry[] {
  const ordered = [...entries].sort((left, right) => left.order - right.order);
  const continuities: readonly string[] | null = chip.continuities;
  return continuities === null
    ? ordered
    : ordered.filter(
        (entry) =>
          continuities.includes(entry.continuity) || chip.entryIds?.includes(entry.id) === true,
      );
}

/** Rows name their continuity where a chip mixes several and does not list them by year. */
export function showsContinuity(chip: ScreenChip): boolean {
  return chip.continuities?.length !== 1 && chip.grouping?.kind !== "year";
}

/** One section of entries, in the order given. */
interface Section {
  title: string;
  entries: ScreenEntry[];
}

function bucket(entries: readonly ScreenEntry[], titleOf: (entry: ScreenEntry) => string) {
  const sections = new Map<string, ScreenEntry[]>();
  for (const entry of entries) {
    const title = titleOf(entry);
    sections.set(title, [...(sections.get(title) ?? []), entry]);
  }
  return [...sections].map(([title, rows]): Section => ({ title, entries: rows }));
}

/** By label, not id, so two ids with one label (old and new catalog) share a section. */
function continuitySections(entries: readonly ScreenEntry[]): Section[] {
  return bucket(entries, (entry) => continuityLabel(entry.continuity));
}

/**
 * Oldest first, story order kept inside a year. A release year standing in for the story year of an
 * unreleased title is only a guess, so it never sorts before what its continuity lists ahead of it.
 */
function yearSections(entries: readonly ScreenEntry[]): Section[] {
  const years = new Map<string, number | null>();
  const reached = new Map<string, number>();
  for (const entry of entries) {
    let year = sortYear(entry);
    if (year !== null && entry.chronologicalYear === null && isUnreleased(entry)) {
      year = Math.max(year, reached.get(entry.continuity) ?? year);
    }
    if (year !== null) reached.set(entry.continuity, year);
    years.set(entry.id, year);
  }
  const at = (entry: ScreenEntry) => years.get(entry.id) ?? Number.POSITIVE_INFINITY;
  return bucket(
    [...entries].sort((left, right) => at(left) - at(right) || 0),
    (entry) => {
      const year = years.get(entry.id) ?? null;
      if (year === null) return "Year not announced";
      return year < FOLD_BEFORE ? `Before ${FOLD_BEFORE}` : String(year);
    },
  );
}

/** Phases in number order, each in release order; then what has none. */
function phaseSections(entries: readonly ScreenEntry[]): Section[] {
  const set = SCREEN_ERAS.find((item) => item.continuity === entries[0]?.continuity);
  if (set === undefined) return [];
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const listed = new Set(set.eras.flatMap((era) => era.entryIds));
  return [
    ...set.eras.map((era) => ({
      title: era.title,
      entries: era.entryIds.flatMap((id) => byId.get(id) ?? []),
    })),
    { title: set.noneTitle, entries: entries.filter((entry) => !listed.has(entry.id)) },
  ].filter((section) => section.entries.length > 0);
}

const SECTIONS: Record<ScreenGroupingKind, (entries: readonly ScreenEntry[]) => Section[]> = {
  year: yearSections,
  phase: phaseSections,
  platform: continuitySections,
  studio: continuitySections,
};

function sectionBlocks(
  kind: ScreenGroupingKind,
  entries: readonly ScreenEntry[],
  all: readonly ScreenEntry[],
  options: ScreenRowOptions,
): TimelineBlock[] {
  return SECTIONS[kind](entries).map((section) => ({
    id: `${kind}-${section.title}`,
    title: section.title,
    blurb: "",
    collapsed: false,
    // Years are one list cut into sections, so its stops keep counting.
    restart: kind !== "year",
    rows: toScreenRows(section.entries, options, all),
  }));
}

/**
 * The blocks for one chip: its grouping's sections when `grouped`, else one story-order list. A
 * single continuity keeps the franchise's own blocks. Empty when nothing matches.
 */
export function buildScreenView(
  franchise: ScreenFranchise,
  chip: ScreenChip,
  grouped: boolean,
  stories?: RowStories,
): TimelineBlock[] {
  const entries = chipEntries(franchise.entries, chip);
  if (entries.length === 0) return [];
  const options = { stories, label: showsContinuity(chip) };
  if (grouped && chip.grouping !== undefined) {
    // Sections carry the platform or studio name, so their rows need no label.
    const label = chip.grouping.kind === "phase" && options.label;
    return sectionBlocks(chip.grouping.kind, entries, franchise.entries, { stories, label });
  }
  if (chip.continuities?.length === 1)
    return toScreenBlocks({ ...franchise, entries }, { stories });
  return toScreenBlocks({ ...franchise, groups: [], entries }, options);
}

/** Rows a chip would show, for the count beside its label. Markers are not watchable. */
export function chipCount(franchise: ScreenFranchise, chip: ScreenChip): number {
  return buildScreenView(franchise, chip, chip.grouping?.defaultOn === true)
    .flatMap((block) => block.rows)
    .filter((row) => row.kind === "title").length;
}
