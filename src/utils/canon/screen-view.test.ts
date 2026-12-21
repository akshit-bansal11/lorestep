import { describe, expect, it } from "vitest";
import { SCREEN_CHIPS } from "@/constants/canon/screen-views";
import type { ScreenEntry, ScreenFranchise } from "@/types/canon/screen";
import {
  buildScreenView,
  chipCount,
  chipEntries,
  isMixed,
  resolveChip,
} from "@/utils/canon/screen-view";

function entry(id: string, order: number, overrides: Partial<ScreenEntry> = {}): ScreenEntry {
  return {
    id,
    order,
    group: null,
    kind: "title",
    name: id,
    type: "movie",
    year: 2000 + order,
    chronologicalYear: null,
    seasons: null,
    episodes: null,
    tag: null,
    note: "plain note",
    continuity: "mcu",
    storyOrder: order,
    recommended: null,
    impact: null,
    ...overrides,
  };
}

const franchise: ScreenFranchise = {
  id: "marvel",
  order: 0,
  title: "Marvel",
  description: "",
  source: "watch-orders",
  groups: [{ id: "g", name: "Group", blurb: "", side: true }],
  entries: [
    entry("c", 2, { continuity: "sony", recommended: false, impact: "Stands alone." }),
    entry("a", 0, { recommended: true, impact: "Sets it up." }),
    entry("b", 1, { continuity: "netflix", recommended: true }),
    entry("d", 3, { continuity: "fox", group: "g" }),
  ],
};

const chips = SCREEN_CHIPS.marvel ?? [];
const chip = (id: string) => resolveChip(chips, id);

describe("resolveChip", () => {
  it("falls back to the first chip, recommended, for a missing or unknown value", () => {
    expect(resolveChip(chips, null).id).toBe("recommended");
    expect(resolveChip(chips, "nonsense").id).toBe("recommended");
    expect(chip("mcu").id).toBe("mcu");
  });
});

describe("chipEntries and chipCount", () => {
  it("filters by continuity, in story order", () => {
    expect(chipEntries(franchise.entries, chip("mcu")).map((e) => e.id)).toEqual(["a"]);
    expect(chipEntries(franchise.entries, chip("sony-fox")).map((e) => e.id)).toEqual(["c", "d"]);
  });

  it("shows everything for the complete chip and only judged-in rows for recommended", () => {
    expect(chipCount(franchise.entries, chip("complete"))).toBe(4);
    expect(chipCount(franchise.entries, chip("recommended"))).toBe(2);
  });

  it("counts a continuity with no rows as zero", () => {
    expect(chipCount(franchise.entries, resolveChip(SCREEN_CHIPS.dc ?? [], "arrowverse"))).toBe(0);
  });
});

describe("buildScreenView", () => {
  it("splits recommended rows from an Optional section that shows the impact line", () => {
    const blocks = buildScreenView(franchise, chip("recommended"), false);

    expect(blocks.map((block) => block.id)).toEqual(["recommended", "optional"]);
    expect(blocks[0]?.rows.map((row) => row.id)).toEqual(["a", "b"]);
    expect(blocks[1]?.rows.map((row) => [row.id, row.note])).toEqual([["c", "Stands alone."]]);
    expect(blocks[1]).toMatchObject({ title: "Optional", restart: true });
  });

  it("is empty, not invented, while nothing has been judged", () => {
    const unjudged = { ...franchise, entries: [entry("a", 0)] };

    expect(buildScreenView(unjudged, chip("recommended"), false)).toEqual([]);
  });

  it("labels each row with its continuity in one flat list when mixed", () => {
    const blocks = buildScreenView(franchise, chip("complete"), false);

    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.rows.map((row) => row.id)).toEqual(["a", "b", "c", "d"]);
    expect(blocks[0]?.rows[1]?.bits[0]).toEqual(["continuity", "Netflix"]);
  });

  it("makes one section per continuity when grouped", () => {
    const blocks = buildScreenView(franchise, chip("complete"), true);

    expect(blocks.map((block) => block.title)).toEqual(["MCU", "Netflix", "Sony", "Fox"]);
    expect(blocks.every((block) => block.restart)).toBe(true);
  });

  it("keeps the franchise's groups for a single continuity and never labels rows", () => {
    const blocks = buildScreenView(franchise, chip("mcu"), true);

    expect(blocks[0]?.rows[0]?.bits.some(([field]) => field === "continuity")).toBe(false);
    expect(isMixed(chip("mcu"))).toBe(false);
    expect(isMixed(chip("complete"))).toBe(true);
    expect(isMixed(chip("recommended"))).toBe(false);
  });

  it("is empty for a chip with no rows", () => {
    const dc = resolveChip(SCREEN_CHIPS.dc ?? [], "dcau");

    expect(buildScreenView(franchise, dc, false)).toEqual([]);
  });
});
