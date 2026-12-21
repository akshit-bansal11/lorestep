import { describe, expect, it } from "vitest";
import {
  type ImportedEntry,
  type ImportedFranchise,
  importResearch,
  type ResearchRow,
  renderSources,
  rowName,
} from "@/utils/canon/import-research";

function entry(overrides: Partial<ImportedEntry>): ImportedEntry {
  return {
    id: "iron-man",
    order: 0,
    group: null,
    kind: "title",
    name: "Iron Man",
    type: "movie",
    year: 2008,
    chronologicalYear: "2010",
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

function row(overrides: Partial<ResearchRow>): ResearchRow {
  return {
    continuity: "mcu",
    title: "Iron Man",
    type: "movie",
    season: null,
    episodes: null,
    year: 2008,
    chronologicalYear: null,
    storyOrder: 1,
    recommended: null,
    impact: null,
    sources: ["https://example.test/a"],
    ...overrides,
  };
}

function marvel(...entries: ImportedEntry[]): ImportedFranchise[] {
  return [
    { id: "marvel", entries },
    { id: "dc", entries: [] },
  ];
}

describe("rowName", () => {
  it("uses the existing season and episode name pattern", () => {
    expect(rowName({ title: "Daredevil", season: 2, episodes: "1-4" })).toBe(
      "Daredevil (Season 2, Ep 1-4)",
    );
    expect(rowName({ title: "Daredevil", season: 2, episodes: null })).toBe("Daredevil (Season 2)");
    expect(rowName({ title: "Iron Man", season: null, episodes: null })).toBe("Iron Man");
  });
});

describe("importResearch", () => {
  it("fills the judgement on a row that already exists instead of duplicating it", () => {
    const data = marvel(entry({}));

    const result = importResearch(data, [row({ recommended: true, impact: "Starts it all." })]);

    expect(result).toMatchObject({ added: 0, merged: 1 });
    expect(data[0]?.entries).toHaveLength(1);
    expect(data[0]?.entries[0]).toMatchObject({ recommended: true, impact: "Starts it all." });
  });

  it("routes a DC continuity to the dc franchise and slots it by year", () => {
    const data = marvel(entry({}));
    data[1]?.entries.push(entry({ id: "man-of-steel", name: "Man of Steel", continuity: "dceu" }));

    importResearch(data, [
      row({
        continuity: "dceu",
        title: "Batman v Superman",
        year: 2016,
        chronologicalYear: "2015",
      }),
      row({ continuity: "dceu", title: "Wonder Woman", year: 2017, chronologicalYear: "1918" }),
    ]);

    expect(data[1]?.entries.map((item) => item.id)).toEqual([
      "wonder-woman",
      "man-of-steel",
      "batman-v-superman",
    ]);
    expect(data[1]?.entries.map((item) => item.order)).toEqual([0, 1, 2]);
  });

  it("replaces a whole-season row when its episode split arrives", () => {
    const data = marvel(
      entry({ id: "dd-2", name: "Daredevil (Season 2)", continuity: "netflix", year: 2016 }),
    );

    const result = importResearch(data, [
      row({ continuity: "netflix", title: "Daredevil", season: 2, episodes: "1-4", year: 2016 }),
      row({ continuity: "netflix", title: "Daredevil", season: 2, episodes: "5-13", year: 2016 }),
    ]);

    expect(result).toMatchObject({ added: 2, replaced: 1 });
    expect(data[0]?.entries.map((item) => item.name)).toEqual([
      "Daredevil (Season 2, Ep 1-4)",
      "Daredevil (Season 2, Ep 5-13)",
    ]);
    expect(data[0]?.entries[0]).toMatchObject({ season: 2, episodeRange: "1-4" });
  });

  it("keeps ids unique and recounts story order per continuity", () => {
    const data = marvel(entry({ name: "Iron Man (2008)" }));

    importResearch(data, [row({ title: "Iron Man", year: 2009, continuity: "sony" })]);

    const ids = data[0]?.entries.map((item) => item.id);
    expect(new Set(ids).size).toBe(2);
    expect(data[0]?.entries.map((item) => item.storyOrder)).toEqual([1, 1]);
  });
});

describe("renderSources", () => {
  it("lists each row with its links and keeps them out of the data", () => {
    const text = renderSources([
      {
        franchise: "marvel",
        name: "Iron Man",
        continuity: "mcu",
        sources: ["https://example.test/a"],
      },
      { franchise: "dc", name: "Joker", continuity: "dc-film-other", sources: [] },
    ]);

    expect(text).toContain("- marvel / mcu: Iron Man: https://example.test/a");
    expect(text).toContain("- dc / dc-film-other: Joker: no source given");
  });
});
