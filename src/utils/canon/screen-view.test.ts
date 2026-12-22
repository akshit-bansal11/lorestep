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
    entry("c", 2, { continuity: "sony" }),
    entry("a", 0),
    entry("b", 1, { continuity: "netflix" }),
    entry("d", 3, { continuity: "fox", group: "g" }),
  ],
};

const chips = SCREEN_CHIPS.marvel ?? [];
const chip = (id: string) => resolveChip(chips, id);

describe("resolveChip", () => {
  it("defaults to MCU for Marvel and ALL for DC", () => {
    expect(resolveChip(chips, null).id).toBe("mcu");
    expect(resolveChip(chips, "recommended").id).toBe("mcu");
    expect(resolveChip(SCREEN_CHIPS.dc ?? [], null).id).toBe("all");
    expect(chip("complete").id).toBe("complete");
  });
});

describe("chipEntries and chipCount", () => {
  it("filters by continuity, in story order", () => {
    expect(chipEntries(franchise.entries, chip("mcu")).map((e) => e.id)).toEqual(["a"]);
    expect(chipEntries(franchise.entries, chip("sony-fox")).map((e) => e.id)).toEqual(["c", "d"]);
  });

  it("counts rows, and zero for a continuity with none", () => {
    expect(chipCount(franchise, chip("complete"))).toBe(4);
    expect(chipCount(franchise, resolveChip(SCREEN_CHIPS.dc ?? [], "arrowverse"))).toBe(0);
  });
});

describe("buildScreenView", () => {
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
  });

  it("is empty for a chip with no rows", () => {
    const dc = resolveChip(SCREEN_CHIPS.dc ?? [], "dcau");

    expect(buildScreenView(franchise, dc, false)).toEqual([]);
  });
});
