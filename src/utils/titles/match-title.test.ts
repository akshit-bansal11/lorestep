import { describe, expect, it } from "vitest";
import {
  auditRecord,
  classifyMatch,
  cleanTitle,
  type MatchCandidate,
  normalizeTitle,
  subtitleOf,
} from "@/utils/titles/match-title";

const movie = (id: number, title: string, year: number | null, alt: string[] = []) =>
  ({ id, kind: "movie", title, altTitles: alt, year }) satisfies MatchCandidate;
const show = (id: number, title: string, year: number | null) =>
  ({ id, kind: "tv", title, altTitles: [], year }) satisfies MatchCandidate;

describe("normalizeTitle", () => {
  it("folds case, accents, ampersands, punctuation and a leading article", () => {
    expect(normalizeTitle("The Légend & Co.: Part 2")).toBe("legend and co part 2");
  });
});

describe("classifyMatch", () => {
  const target = { name: "Iron Man", year: 2008, kind: "movie" } as const;

  it("matches an identical name within a year", () => {
    const result = classifyMatch(target, [
      movie(1, "Iron Man", 2008),
      movie(2, "Iron Man 2", 2010),
    ]);
    expect(result).toMatchObject({ status: "match", candidate: { id: 1 } });
  });

  it("tolerates one year of drift, not two", () => {
    expect(classifyMatch(target, [movie(1, "Iron Man", 2009)]).status).toBe("match");
    expect(classifyMatch(target, [movie(1, "Iron Man", 2010)]).status).toBe("review");
  });

  it("matches through an alternative title", () => {
    const result = classifyMatch(target, [movie(1, "Homme de fer", 2008, ["Iron Man"])]);
    expect(result.status).toBe("match");
  });

  it("prefers the closest year when several share a name", () => {
    const result = classifyMatch(target, [movie(1, "Iron Man", 2009), movie(2, "Iron Man", 2008)]);
    expect(result).toMatchObject({ status: "match", candidate: { id: 2 } });
  });

  it("sends equally good records to review", () => {
    const result = classifyMatch(target, [movie(1, "Iron Man", 2008), movie(2, "Iron Man", 2008)]);
    expect(result.status).toBe("review");
  });

  it("drops the wrong kind when the dataset names one", () => {
    const result = classifyMatch({ ...target, kind: "tv" }, [movie(1, "Iron Man", 2008)]);
    expect(result.status).toBe("none");
  });

  it("lets movie and tv compete when the kind is unknown, and reviews a tie", () => {
    const open = { name: "Arcane", year: 2021, kind: null } as const;
    expect(classifyMatch(open, [show(5, "Arcane", 2021)]).status).toBe("match");
    expect(classifyMatch(open, [show(5, "Arcane", 2021), movie(6, "Arcane", 2021)]).status).toBe(
      "review",
    );
  });

  it("reviews a close name but never matches it", () => {
    const result = classifyMatch(
      { name: "Spider-Man Into the Spider-Verse", year: 2018, kind: "movie" },
      [movie(1, "Spider-Man: Into the Spider-Verse 2", 2018)],
    );
    expect(result.status).toBe("review");
  });

  it("returns none when nothing resembles the title", () => {
    expect(classifyMatch(target, [movie(1, "Casablanca", 1942)]).status).toBe("none");
    expect(classifyMatch(target, []).status).toBe("none");
  });
});

describe("cleanTitle and subtitleOf", () => {
  it("strips a season, part or year suffix and notes a series", () => {
    expect(cleanTitle("Loki (Season 2)")).toEqual({ name: "Loki", series: true, year: null });
    expect(cleanTitle("The Clone Wars (Series)")).toMatchObject({
      name: "The Clone Wars",
      series: true,
    });
    expect(cleanTitle("Star Wars: Clone Wars (2003)")).toEqual({
      name: "Star Wars: Clone Wars",
      series: false,
      year: 2003,
    });
    expect(cleanTitle("Iron Man")).toEqual({ name: "Iron Man", series: false, year: null });
  });

  it.each([
    ["Batman: The Animated Series (Ep 1-31)", "Batman: The Animated Series"],
    ["Invasion! (Arrow) (Season 5, Ep 8)", "Arrow"],
    [
      "Crisis on Infinite Earths, Part Five (Legends of Tomorrow) (Season 5, Ep special)",
      "DC's Legends of Tomorrow",
    ],
    ["The Flash (Armageddon) (Season 8)", "The Flash"],
    ["The Flash: It's My Party and I'll Die If I Want To (Season 9, Ep 9)", "The Flash"],
  ])("reads the show out of %s", (row, name) => {
    expect(cleanTitle(row)).toEqual({ name, series: true, year: null });
  });

  it("returns a subtitle only when it can stand alone", () => {
    expect(subtitleOf("Episode IV: A New Hope")).toBe("A New Hope");
    expect(subtitleOf("Thor: Ragnarok")).toBeNull();
  });
});

describe("classifyMatch, failure classes from the first run", () => {
  it("lets a season row match the show that began earlier, but not a 1961 namesake", () => {
    const loki = { name: "Loki", year: 2023, kind: "tv", span: 15 } as const;
    expect(classifyMatch(loki, [show(1, "Loki", 2021)])).toMatchObject({ status: "match" });
    const defenders = { name: "The Defenders", year: 2017, kind: "tv", span: 15 } as const;
    expect(classifyMatch(defenders, [show(2, "The Defenders", 1961)]).status).not.toBe("match");
  });

  it("takes the 2014 Flash and the Supergirl series, not the 1990 show or the 1984 film", () => {
    const flash = { name: "The Flash", year: 2023, kind: "tv", span: 15 } as const;
    expect(
      classifyMatch(flash, [show(1, "The Flash", 1990), show(2, "The Flash", 2014)]),
    ).toMatchObject({ status: "match", candidate: { id: 2 } });
    const supergirl = { name: "Supergirl", year: 2016, kind: "tv", span: 15 } as const;
    expect(
      classifyMatch(supergirl, [movie(3, "Supergirl", 1984), show(4, "Supergirl", 2015)]),
    ).toMatchObject({ status: "match", candidate: { id: 4 } });
  });

  it("matches a subtitle against the full franchise title", () => {
    const target = { name: "Episode IV: A New Hope", year: 1977, kind: "movie" } as const;
    const result = classifyMatch(target, [movie(1, "Star Wars: Episode IV - A New Hope", 1977)]);
    expect(result).toMatchObject({ status: "match", candidate: { id: 1 } });
  });

  it("matches a title contained in a longer one, never one that adds a number", () => {
    const towers = { name: "The Two Towers", year: 2002, kind: "movie" } as const;
    expect(
      classifyMatch(towers, [movie(1, "The Lord of the Rings: The Two Towers", 2002)]).status,
    ).toBe("match");
    const thor = { name: "Thor", year: 2011, kind: "movie" } as const;
    expect(classifyMatch(thor, [movie(1, "Thor 2", 2011)]).status).toBe("none");
    expect(
      classifyMatch({ name: "Inhumans", year: 2017, kind: "tv" }, [
        show(3, "Marvel's Inhumans", 2017),
      ]).status,
    ).toBe("match");
  });

  it("reads digits, number words and roman numerals alike", () => {
    expect(normalizeTitle("The Fantastic Four: First Steps")).toBe(
      normalizeTitle("The Fantastic 4: First Steps"),
    );
    expect(normalizeTitle("Alan Wake II")).toBe(normalizeTitle("Alan Wake 2"));
  });

  it("prefers the main release when a remaster and a port share the name", () => {
    const target = { name: "Final Fantasy VII", year: 1997, kind: "game" } as const;
    const game = (id: number, priority: number) =>
      ({
        id,
        kind: "game",
        title: "Final Fantasy VII",
        altTitles: [],
        year: 1998,
        priority,
      }) satisfies MatchCandidate;
    expect(classifyMatch(target, [game(1, 2), game(2, 0), game(3, 1)])).toMatchObject({
      status: "match",
      candidate: { id: 2 },
    });
  });
});

describe("records without a year", () => {
  it("go to review when the row has one, and match when it has none", () => {
    const row = { name: "Birds of Prey", year: 2020, kind: "movie" } as const;
    expect(classifyMatch(row, [movie(1, "Birds of Prey", null)]).status).toBe("review");
    expect(classifyMatch({ ...row, year: null }, [movie(1, "Birds of Prey", null)]).status).toBe(
      "match",
    );
  });
});

describe("auditRecord", () => {
  const record = { title: "Loki", altTitles: [], year: 2021, poster: "p" };

  it("passes a season row aired after the show began", () => {
    expect(auditRecord({ name: "Loki", year: 2023, series: true }, record)).toEqual([]);
  });

  it("lists a distant year, a season before the show, another title and no poster", () => {
    expect(auditRecord({ name: "Loki", year: 2023, series: false }, record)).toEqual([
      "years 2023 vs 2021",
    ]);
    expect(auditRecord({ name: "Loki", year: 2019, series: true }, record)).toEqual([
      "aired 2019, show began 2021",
    ]);
    expect(
      auditRecord(
        { name: "Thor", year: 2021, series: false },
        { ...record, year: null, poster: null },
      ),
    ).toEqual(["no provider year", "different title", "no poster"]);
  });
});
