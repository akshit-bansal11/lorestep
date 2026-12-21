import { describe, expect, it } from "vitest";
import { classifyMatch, type MatchCandidate, normalizeTitle } from "@/utils/titles/match-title";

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
