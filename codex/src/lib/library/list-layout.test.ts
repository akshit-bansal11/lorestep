import { describe, expect, it } from "vitest";
import { listRange, listScrollTopToReveal } from "./list-layout";

describe("listRange", () => {
  it.each([
    { name: "at scroll 0", scrollTop: 0, expected: { start: 0, end: 12 } },
    { name: "mid list", scrollTop: 2000, expected: { start: 43, end: 56 } },
    { name: "past the end", scrollTop: 90000, expected: { start: 100, end: 100 } },
  ])("100 rows of a 400 px viewport $name yields $expected", ({ scrollTop, expected }) => {
    expect(listRange(scrollTop, 400, 100)).toEqual(expected);
  });

  it("an empty list yields an empty range", () => {
    expect(listRange(0, 400, 0)).toEqual({ start: 0, end: 0 });
  });
});

describe("listScrollTopToReveal", () => {
  it.each([
    { name: "visible row is unchanged", index: 5, scrollTop: 100, expected: 100 },
    { name: "row above scrolls up to its top", index: 1, scrollTop: 500, expected: 44 },
    { name: "row below scrolls to its bottom edge", index: 20, scrollTop: 0, expected: 568 },
  ])("400 px viewport: $name", ({ index, scrollTop, expected }) => {
    expect(listScrollTopToReveal(index, scrollTop, 400)).toBe(expected);
  });
});
