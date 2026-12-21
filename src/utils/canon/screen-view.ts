import { RECOMMENDED_CHIP_ID, RECOMMENDED_SECTIONS } from "@/constants/canon/screen-views";
import type { ScreenEntry, ScreenFranchise } from "@/types/canon/screen";
import type { ScreenChip } from "@/types/canon/screen-view";
import type { TimelineBlock } from "@/types/canon/timeline";
import { continuityLabel, toScreenBlocks, toScreenRows } from "@/utils/canon/to-screen-blocks";

function byOrder(entries: readonly ScreenEntry[]): ScreenEntry[] {
  return [...entries].sort((left, right) => left.order - right.order);
}

/** The chip named by the `?view=` value, else the first (the recommended one). */
export function resolveChip(chips: readonly ScreenChip[], param: string | null): ScreenChip {
  const [first] = chips;
  if (first === undefined) throw new Error("A franchise with chips needs at least one chip.");
  return chips.find((chip) => chip.id === param) ?? first;
}

/** The rows a chip shows, in story order. The recommended chip shows only the rows judged in. */
export function chipEntries(entries: readonly ScreenEntry[], chip: ScreenChip): ScreenEntry[] {
  const ordered = byOrder(entries);
  if (chip.id === RECOMMENDED_CHIP_ID) return ordered.filter((entry) => entry.recommended === true);
  const { continuities } = chip;
  return continuities === null
    ? ordered
    : ordered.filter((entry) => continuities.includes(entry.continuity));
}

/** Titles a chip would show, for the count beside its label. Markers are not watchable. */
export function chipCount(entries: readonly ScreenEntry[], chip: ScreenChip): number {
  return chipEntries(entries, chip).filter((entry) => entry.kind === "title").length;
}

/** Whether a chip mixes continuities, so rows carry a label and sections become possible. */
export function isMixed(chip: ScreenChip): boolean {
  if (chip.id === RECOMMENDED_CHIP_ID) return false;
  return chip.continuities === null || chip.continuities.length > 1;
}

function recommendedMain(franchiseId: string, main: readonly ScreenEntry[]): TimelineBlock[] {
  const sections = RECOMMENDED_SECTIONS[franchiseId];
  if (sections === undefined) {
    const rows = toScreenRows(main, { label: true, impact: true });
    return [{ id: "recommended", title: null, blurb: "", collapsed: false, restart: false, rows }];
  }
  return sections
    .map((section) => {
      const inSection = main
        .filter((entry) => section.continuities.includes(entry.continuity))
        .sort(
          (left, right) =>
            section.continuities.indexOf(left.continuity) -
              section.continuities.indexOf(right.continuity) || left.storyOrder - right.storyOrder,
        );
      return {
        id: `recommended-${section.id}`,
        title: section.label,
        blurb: "",
        collapsed: false,
        restart: true,
        rows: toScreenRows(inSection, { impact: true }),
      };
    })
    .filter((block) => block.rows.length > 0);
}

function recommendedBlocks(franchiseId: string, entries: readonly ScreenEntry[]): TimelineBlock[] {
  const options = { label: true, impact: true };
  const main = byOrder(entries).filter((entry) => entry.recommended === true);
  const optional = byOrder(entries).filter((entry) => entry.recommended === false);
  const blocks = recommendedMain(franchiseId, main);
  if (optional.length > 0) {
    blocks.push({
      id: "optional",
      title: "Optional",
      blurb: "Standalone projects that do not change the main story.",
      collapsed: false,
      restart: true,
      rows: toScreenRows(optional, options),
    });
  }
  return blocks;
}

function continuityBlocks(entries: readonly ScreenEntry[]): TimelineBlock[] {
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
    rows: toScreenRows(rows),
  }));
}

/**
 * The blocks for one chip. Recommended is the main line then an "Optional" section; a mixed chip
 * is one story-order list with a continuity label per row, or one section per continuity when
 * `grouped`; a single continuity keeps the franchise's own blocks. Empty when nothing matches.
 */
export function buildScreenView(
  franchise: ScreenFranchise,
  chip: ScreenChip,
  grouped: boolean,
): TimelineBlock[] {
  if (chip.id === RECOMMENDED_CHIP_ID) {
    // Nothing judged yet: an empty list lets the page say so instead of showing a made-up order.
    return franchise.entries.some((entry) => entry.recommended !== null)
      ? recommendedBlocks(franchise.id, franchise.entries)
      : [];
  }

  const entries = chipEntries(franchise.entries, chip);
  if (entries.length === 0) return [];
  if (!isMixed(chip)) return toScreenBlocks({ ...franchise, entries });
  if (grouped) return continuityBlocks(entries);
  return toScreenBlocks({ ...franchise, groups: [], entries }, { label: true });
}
