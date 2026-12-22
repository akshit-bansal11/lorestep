import { describe, expect, it } from "vitest";
import type { ScreenEntry, ScreenFranchise } from "@/types/canon/screen";
import { toScreenBlocks } from "@/utils/canon/to-screen-blocks";

function makeEntry(overrides: Partial<ScreenEntry> = {}): ScreenEntry {
  return {
    id: "iron-man",
    order: 0,
    group: null,
    kind: "title",
    name: "Iron Man",
    type: "movie",
    year: 2008,
    chronologicalYear: null,
    seasons: null,
    episodes: null,
    tag: null,
    note: "",
    continuity: "mcu",
    storyOrder: 1,
    recommended: null,
    impact: null,
    ...overrides,
  };
}

function makeFranchise(
  entries: ScreenEntry[],
  groups: ScreenFranchise["groups"] = [],
): ScreenFranchise {
  return {
    id: "mcu",
    order: 0,
    title: "Marvel Cinematic Universe",
    description: "",
    source: "watch-orders",
    groups,
    entries,
  };
}

describe("toScreenBlocks", () => {
  it("turns a flat run into one untitled block sorted by order", () => {
    const franchise = makeFranchise([
      makeEntry({ id: "second", name: "Second", order: 2 }),
      makeEntry({ id: "first", name: "First", order: 1 }),
    ]);

    const blocks = toScreenBlocks(franchise);

    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({
      id: "ungrouped",
      title: null,
      blurb: "",
      collapsed: false,
      restart: false,
    });
    expect(blocks[0]?.rows.map((row) => row.id)).toEqual(["first", "second"]);
  });

  it("marks a side group as collapsed and restart", () => {
    const franchise = makeFranchise(
      [
        makeEntry({ id: "main", order: 0, group: "phase-1" }),
        makeEntry({ id: "side", order: 1, group: "spin-offs" }),
      ],
      [
        { id: "phase-1", name: "Phase 1", blurb: "Main run." },
        { id: "spin-offs", name: "Spin-offs", blurb: "Optional.", side: true },
      ],
    );

    const blocks = toScreenBlocks(franchise);

    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({
      id: "phase-1",
      title: "Phase 1",
      blurb: "Main run.",
      collapsed: false,
      restart: false,
    });
    expect(blocks[1]).toMatchObject({
      id: "spin-offs",
      title: "Spin-offs",
      blurb: "Optional.",
      collapsed: true,
      restart: true,
    });
  });

  it("gives a marker row kind marker and log null", () => {
    const franchise = makeFranchise([
      makeEntry({
        id: "aos-marker",
        kind: "marker",
        name: "AoS S1 Ep 1-7",
        type: null,
        year: null,
        note: "ignored",
      }),
    ]);

    const blocks = toScreenBlocks(franchise);

    expect(blocks[0]?.rows[0]).toEqual({
      id: "aos-marker",
      kind: "marker",
      title: "AoS S1 Ep 1-7",
      bits: [],
      note: "",
      log: null,
    });
  });

  it("omits chronologicalYear when it matches year and keeps it when different", () => {
    const franchise = makeFranchise([
      makeEntry({ id: "same", year: 2016, chronologicalYear: "2016" }),
      makeEntry({ id: "diff", order: 1, year: 2021, chronologicalYear: "2016" }),
    ]);

    const blocks = toScreenBlocks(franchise);

    expect(blocks[0]?.rows[0]?.bits).toEqual([
      ["type", "film"],
      ["year", "Released 2016"],
    ]);
    expect(blocks[0]?.rows[1]?.bits).toEqual([
      ["type", "film"],
      ["year", "Released 2021"],
      ["chronologicalYear", "Set in 2016"],
    ]);
  });

  it("shows nothing for a tag that has no proper name", () => {
    const blocks = toScreenBlocks(makeFranchise([makeEntry({ id: "a", tag: "internal" })]));

    expect(blocks[0]?.rows[0]?.bits.map(([field]) => field)).not.toContain("tag");
  });

  it("maps tv row log kind to series and keeps metadata bits in order", () => {
    const franchise = makeFranchise([
      makeEntry({
        id: "andor",
        name: "Andor",
        type: "tv",
        year: 2022,
        chronologicalYear: "5 BBY",
        seasons: 2,
        episodes: 24,
        tag: "lionsgate",
        note: "Start here.",
      }),
    ]);

    const blocks = toScreenBlocks(franchise, { stories: { andor: "A spy story." } });
    const row = blocks[0]?.rows[0];

    expect(row?.bits).toEqual([
      ["type", "series"],
      ["year", "Released 2022"],
      ["chronologicalYear", "Set in 5 BBY"],
      ["seasons", "2 seasons"],
      ["episodes", "24 ep"],
      ["tag", "Lionsgate"],
    ]);
    expect(row?.note).toBe("A spy story.");
    expect(row?.log).toEqual({
      title: "Andor",
      year: 2022,
      kind: "series",
      kindChoices: ["series"],
      gameId: null,
    });
  });
});
