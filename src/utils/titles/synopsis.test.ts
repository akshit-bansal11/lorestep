import { describe, expect, it } from "vitest";
import { pickSynopsis, synopsisKeys, toSynopsis } from "@/utils/titles/synopsis";

const stored = { "tmdb:tv:5": "show", "tmdb:tv:5:s3": "season", "tmdb:tv:5:s3e8": "episode" };
const pick = (...names: string[]) =>
  pickSynopsis(
    stored,
    synopsisKeys(
      "tmdb:tv:5",
      names.map((name) => ({ name })),
    ),
  );

describe("synopsisKeys", () => {
  it("uses the episode, then the season, then the show", () => {
    const keys = synopsisKeys("tmdb:tv:5", [{ name: "Invasion! (Arrow) (Season 3, Ep 8)" }]);

    expect(keys).toEqual(["tmdb:tv:5:s3e8", "tmdb:tv:5:s3", "tmdb:tv:5"]);
    expect(pickSynopsis({ "tmdb:tv:5:s3": "season" }, keys)).toBe("season");
    expect(pickSynopsis({ "tmdb:tv:5": "show" }, keys)).toBe("show");
    expect(pickSynopsis({}, keys)).toBe("");
  });

  it("uses the season for a single-season row", () => {
    expect(pick("Show (Season 3, Ep 1-7)")).toBe("season");
    expect(pick("Show (Season 3)")).toBe("season");
    expect(pick("Show")).toBe("show");
  });

  it("uses the season for a row merged within it, and the show across seasons", () => {
    expect(pick("Show (Season 3, Ep 1-7)", "Show (Season 3, Ep 8)")).toBe("season");
    expect(pick("Show (Season 3)", "Show (Season 4)")).toBe("show");
  });

  it("ignores season numbers for a film or game", () => {
    expect(synopsisKeys("igdb:1", [{ name: "Game: Season 2" }])).toEqual(["igdb:1"]);
  });
});

describe("toSynopsis", () => {
  it("keeps short text as one line and returns null for none", () => {
    expect(toSynopsis("  One.\n\nTwo. ", 20)).toBe("One. Two.");
    expect(toSynopsis(" ", 20)).toBeNull();
    expect(toSynopsis(undefined, 20)).toBeNull();
  });

  it("cuts at a sentence end, else a word end, within the limit", () => {
    expect(toSynopsis("A first sentence. Then much more text", 24)).toBe("A first sentence. …");
    expect(toSynopsis("alpha beta, gamma delta", 14)).toBe("alpha beta…");
    expect(toSynopsis("x".repeat(30), 10)).toBe(`${"x".repeat(9)}…`);
  });
});
