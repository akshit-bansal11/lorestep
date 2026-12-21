import { describe, expect, it } from "vitest";
import { parseRating, ratingAriaLabel, ratingOptions, starFills } from "./rating";

describe("ratingOptions", () => {
  it("returns 11 options starting with Not rated and singular 1 star", () => {
    expect(ratingOptions()).toEqual([
      { value: "", label: "Not rated" },
      { value: "1", label: "0.5 stars" },
      { value: "2", label: "1 star" },
      { value: "3", label: "1.5 stars" },
      { value: "4", label: "2 stars" },
      { value: "5", label: "2.5 stars" },
      { value: "6", label: "3 stars" },
      { value: "7", label: "3.5 stars" },
      { value: "8", label: "4 stars" },
      { value: "9", label: "4.5 stars" },
      { value: "10", label: "5 stars" },
    ]);
  });
});

describe("parseRating", () => {
  it.each<{ raw: string; expected: number | null }>([
    { raw: "", expected: null },
    { raw: "1", expected: 1 },
    { raw: "7", expected: 7 },
    { raw: "10", expected: 10 },
    { raw: "0", expected: null },
    { raw: "11", expected: null },
    { raw: "01", expected: null },
    { raw: "1.5", expected: null },
    { raw: "x", expected: null },
  ])("parses $raw to $expected", ({ raw, expected }) => {
    expect(parseRating(raw)).toBe(expected);
  });
});

describe("starFills", () => {
  const fills = (rating: number | null) => starFills(rating).map((star) => star.fill);
  it("shows five empty stars when not rated", () => {
    expect(fills(null)).toEqual(["empty", "empty", "empty", "empty", "empty"]);
  });
  it("fills whole and half stars from the 10-point scale", () => {
    expect(fills(7)).toEqual(["full", "full", "full", "half", "empty"]);
    expect(fills(10)).toEqual(["full", "full", "full", "full", "full"]);
    expect(fills(1)).toEqual(["half", "empty", "empty", "empty", "empty"]);
  });
});

describe("ratingAriaLabel", () => {
  it("names the rating or says it is not rated", () => {
    expect(ratingAriaLabel(7)).toBe("Rated 7 of 10");
    expect(ratingAriaLabel(null)).toBe("Not rated");
  });
});
