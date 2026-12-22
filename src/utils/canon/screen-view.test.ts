import { describe, expect, it } from "vitest";
import { SCREEN_CHIPS } from "@/constants/canon/screen-views";
import type { ScreenEntry, ScreenFranchise } from "@/types/canon/screen";
import {
  buildScreenView,
  chipCount,
  chipEntries,
  resolveChip,
  showsContinuity,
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
  it("labels each row with its continuity in a mixed platform or studio list", () => {
    const blocks = buildScreenView(franchise, chip("sony-fox"), false);

    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.rows[0]?.bits[0]).toEqual(["continuity", "Sony"]);
  });

  it("names no continuity in the year list, and cuts it into years without restarting", () => {
    const flat = buildScreenView(franchise, chip("complete"), false);
    const blocks = buildScreenView(franchise, chip("complete"), true);

    expect(flat[0]?.rows.flatMap((row) => row.bits.map(([field]) => field))).not.toContain(
      "continuity",
    );
    expect(blocks.map((block) => block.title)).toEqual(["2000", "2001", "2002", "2003"]);
    expect(blocks.every((block) => !block.restart)).toBe(true);
  });

  it("folds years before 1980 and merges a season inside a year, not across two", () => {
    const show = (id: string, order: number, year: number, name: string) =>
      entry(id, order, { name, year, type: "tv" });
    const view = buildScreenView(
      {
        ...franchise,
        entries: [
          entry("old", 0, { chronologicalYear: "1943", year: 2011 }),
          show("x", 1, 2013, "Show (Season 1, Ep 1-2)"),
          show("y", 2, 2013, "Show (Season 1, Ep 3-4)"),
          show("z", 3, 2014, "Show (Season 1, Ep 5-6)"),
        ],
      },
      chip("complete"),
      true,
    );

    expect(view.map((block) => block.title)).toEqual(["Before 1980", "2013", "2014"]);
    expect(view.map((block) => block.rows.map((row) => row.id))).toEqual([["old"], ["x"], ["z"]]);
  });

  it("splits a platform chip by platform and drops a tag that repeats it", () => {
    const view = buildScreenView(
      { ...franchise, entries: [entry("n", 0, { continuity: "netflix", tag: "netflix" })] },
      chip("tv"),
      true,
    );

    expect(view.map((block) => block.title)).toEqual(["Netflix"]);
    expect(view[0]?.rows[0]?.bits.map(([field]) => field)).not.toContain("tag");
  });

  it("orders phases by release and puts the rest last", () => {
    const view = buildScreenView(
      {
        ...franchise,
        entries: [entry("thor", 0), entry("iron-man", 1), entry("nova", 2)],
      },
      chip("mcu"),
      true,
    );

    expect(view.map((block) => block.title)).toEqual(["Phase 1", "No phase announced"]);
    expect(view[0]?.rows.map((row) => row.id)).toEqual(["iron-man", "thor"]);
    expect(view[0]?.rows[0]?.bits[0]).toEqual(["era", "Phase 1"]);
  });

  it("keeps a row from an old catalog in the studios chip under Other studios", () => {
    const view = buildScreenView(
      {
        ...franchise,
        entries: [
          entry("blade", 0, { continuity: "marvel-other" }),
          entry("hulk", 1, { continuity: "other-studios" }),
        ],
      },
      chip("sony-fox"),
      true,
    );

    expect(view.map((block) => block.title)).toEqual(["Other studios"]);
    expect(view[0]?.rows).toHaveLength(2);
  });

  it("gives every mixed chip a grouping", () => {
    for (const item of Object.values(SCREEN_CHIPS).flat()) {
      if (item.continuities?.length !== 1) expect(item.grouping).toBeDefined();
    }
  });

  it("keeps the franchise's groups for a single continuity and never labels rows", () => {
    const blocks = buildScreenView(franchise, chip("mcu"), false);

    expect(blocks[0]?.rows[0]?.bits.some(([field]) => field === "continuity")).toBe(false);
    expect(showsContinuity(chip("mcu"))).toBe(false);
    expect(showsContinuity(chip("tv"))).toBe(true);
  });

  it("is empty for a chip with no rows", () => {
    const dc = resolveChip(SCREEN_CHIPS.dc ?? [], "dcau");

    expect(buildScreenView(franchise, dc, false)).toEqual([]);
  });
});
