import type { ScreenEntry, ScreenFranchise } from "@/types/canon/screen";
import type { ScreenChip } from "@/types/canon/screen-view";
import type { TimelineBlock } from "@/types/canon/timeline";
import { continuityLabel, toScreenBlocks, toScreenRows } from "@/utils/canon/to-screen-blocks";

/** The chip with this id, else the first (the default). */
export function resolveChip(chips: readonly ScreenChip[], id: string | null): ScreenChip {
  const [first] = chips;
  if (first === undefined) throw new Error("A franchise with chips needs at least one chip.");
  return chips.find((chip) => chip.id === id) ?? first;
}

/** The entries a chip shows, in story order. */
export function chipEntries(entries: readonly ScreenEntry[], chip: ScreenChip): ScreenEntry[] {
  const ordered = [...entries].sort((left, right) => left.order - right.order);
  const { continuities } = chip;
  return continuities === null
    ? ordered
    : ordered.filter((entry) => continuities.includes(entry.continuity));
}

/** Whether a chip mixes continuities, so rows carry a label and sections become possible. */
export function isMixed(chip: ScreenChip): boolean {
  return chip.continuities === null || chip.continuities.length > 1;
}

function continuityBlocks(
  entries: readonly ScreenEntry[],
  all: readonly ScreenEntry[],
): TimelineBlock[] {
  const sections = new Map<string, ScreenEntry[]>();
  for (const entry of entries) {
    sections.set(entry.continuity, [...(sections.get(entry.continuity) ?? []), entry]);
  }
  return [...sections].map(([continuity, rows]) => ({
    id: `continuity-${continuity}`,
    title: continuityLabel(continuity),
    blurb: "",
    collapsed: false,
    restart: true,
    rows: toScreenRows(rows, { synopses }, all),
  }));
}

/**
 * The blocks for one chip. A mixed chip is one story-order list with a continuity label per row,
 * or one section per continuity when `grouped`; a single continuity keeps the franchise's own
 * blocks. Empty when nothing matches.
 */
export function buildScreenView(
  franchise: ScreenFranchise,
  chip: ScreenChip,
  grouped: boolean,
): TimelineBlock[] {
  const entries = chipEntries(franchise.entries, chip);
  if (entries.length === 0) return [];
  if (!isMixed(chip)) return toScreenBlocks({ ...franchise, entries }, { synopses });
  if (grouped) return continuityBlocks(entries, franchise.entries, synopses);
  return toScreenBlocks({ ...franchise, groups: [], entries }, { label: true, synopses });
}

/** Rows a chip would show, for the count beside its label. Markers are not watchable. */
export function chipCount(franchise: ScreenFranchise, chip: ScreenChip): number {
  return buildScreenView(franchise, chip, false)
    .flatMap((block) => block.rows)
    .filter((row) => row.kind === "title").length;
}
