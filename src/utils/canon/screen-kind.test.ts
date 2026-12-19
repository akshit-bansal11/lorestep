import { describe, expect, it } from "vitest";
import { kindForScreenType } from "@/utils/canon/screen-kind";

describe("kindForScreenType", () => {
  it("maps tv to series", () => {
    expect(kindForScreenType("tv")).toEqual({
      kind: "series",
      kindChoices: ["series"],
    });
  });

  it("maps movie to movie", () => {
    expect(kindForScreenType("movie")).toEqual({
      kind: "movie",
      kindChoices: ["movie"],
    });
  });

  it("maps animated to null with movie, series, and anime choices", () => {
    expect(kindForScreenType("animated")).toEqual({
      kind: null,
      kindChoices: ["movie", "series", "anime"],
    });
  });

  it("maps special to null with movie, series, and anime choices", () => {
    expect(kindForScreenType("special")).toEqual({
      kind: null,
      kindChoices: ["movie", "series", "anime"],
    });
  });

  it("maps ova to null with movie, series, and anime choices", () => {
    expect(kindForScreenType("ova")).toEqual({
      kind: null,
      kindChoices: ["movie", "series", "anime"],
    });
  });

  it("maps null to null with movie and series choices", () => {
    expect(kindForScreenType(null)).toEqual({
      kind: null,
      kindChoices: ["movie", "series"],
    });
  });
});
