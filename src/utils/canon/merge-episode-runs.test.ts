import { describe, expect, it } from "vitest";
import type { ScreenEntry } from "@/types/canon/screen";
import { mergeEpisodeRuns } from "@/utils/canon/merge-episode-runs";
import { toScreenRows } from "@/utils/canon/to-screen-blocks";

function entry(name: string, overrides: Partial<ScreenEntry> = {}): ScreenEntry {
  return {
    id: name,
    order: 0,
    group: null,
    kind: "title",
    name,
    type: "tv",
    year: 2013,
    chronologicalYear: null,
    seasons: null,
    episodes: null,
    tag: null,
    note: "",
    continuity: "abc",
    storyOrder: 1,
    recommended: null,
    impact: null,
    ...overrides,
  };
}

const names = (entries: ScreenEntry[]) => mergeEpisodeRuns(entries).map((row) => row.name);

const shield = [
  entry("Agents of S.H.I.E.L.D. (Season 1, Ep 1–7)", { note: "Before Thor." }),
  entry("Agents of S.H.I.E.L.D. (Season 1, Ep 8-11)", { note: "After Thor." }),
  entry("Agents of S.H.I.E.L.D. (Season 1, Ep 12-16)", { year: 2014 }),
  entry("Agents of S.H.I.E.L.D. (Season 1, Ep 17–22)", { year: 2014 }),
  entry("Agents of S.H.I.E.L.D. (Season 2, Ep 1-2)", { year: 2014 }),
  entry("Agents of S.H.I.E.L.D. (Season 2, Ep 3)", { year: 2014 }),
];

describe("mergeEpisodeRuns", () => {
  it("folds consecutive parts across a season into one row", () => {
    const rows = mergeEpisodeRuns(shield);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: shield[0]?.id,
      name: "Agents of S.H.I.E.L.D. (Season 1 – Season 2, Ep 1–3)",
      yearText: "2013–2014",
      note: "",
    });
  });

  it("names whole seasons together and sums their episodes", () => {
    const rows = mergeEpisodeRuns([
      entry("Agent Carter (Season 1)", { episodes: 8 }),
      entry("Agent Carter (Season 2)", { episodes: 10 }),
    ]);

    expect(rows.map((row) => [row.name, row.episodes])).toEqual([
      ["Agent Carter (Seasons 1–2)", 18],
    ]);
  });

  it("keeps a gap, and a film in between, apart", () => {
    const first = entry("Show (Season 1, Ep 1-7)");
    const later = entry("Show (Season 1, Ep 9-12)");
    const next = entry("Show (Season 1, Ep 8)");
    const film = entry("A Film", { type: "movie" });

    expect(names([first, later])).toHaveLength(2);
    expect(names([first, film, next])).toHaveLength(3);
  });

  it("never merges a named crossover episode", () => {
    expect(
      names([
        entry("Arrow (Season 5, Ep 1-7)"),
        entry("Invasion! (Arrow) (Season 5, Ep 8)"),
        entry("Arrow (Season 5, Ep 9-23)"),
      ]),
    ).toHaveLength(3);
  });

  it("does not jump to a new season while the old one has episodes left elsewhere", () => {
    const visible = [entry("Show (Season 1, Ep 1-7)"), entry("Show (Season 2, Ep 1)")];
    const all = [...visible, entry("Show (Season 1, Ep 8-10)")];

    expect(mergeEpisodeRuns(visible, all)).toHaveLength(2);
  });

  it("keeps the first part's row id and lists the absorbed ones as anchors", () => {
    const [row] = toScreenRows(shield);

    expect(row?.id).toBe(shield[0]?.id);
    expect(row?.anchors).toEqual(shield.slice(1).map((part) => part.id));
    expect(row?.log?.title).toBe(row?.title);
  });
});

describe("a merged row's story years", () => {
  const rangeOf = (...years: (string | null)[]) =>
    mergeEpisodeRuns(
      years.map((chronologicalYear, index) =>
        entry(`Show (Season 1, Ep ${index + 1})`, { chronologicalYear }),
      ),
    )[0]?.chronologicalYear;

  it("runs from the first part's start to the last part's end", () => {
    expect(rangeOf("2015–2016", "2017")).toBe("2015–2017");
    expect(rangeOf("22–19 BBY", "19 BBY")).toBe("22–19 BBY");
  });

  it("never ends before it starts", () => {
    expect(rangeOf("2091", "2017")).toBe("2091");
    expect(rangeOf("2019", "1931 onward")).toBe("2019");
    expect(rangeOf(null, "2018", "1931 onward")).toBe("2018");
  });
});
