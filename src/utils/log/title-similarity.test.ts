import { describe, expect, it } from "vitest";

import { sameNumerals, similarity } from "@/utils/log/title-similarity";

describe("similarity", () => {
  it("scores punctuation/spacing variants at or above 0.9", () => {
    expect(similarity("ShangriLa Frontier", "Shangri-La Frontier")).toBeGreaterThanOrEqual(0.9);
  });

  it("scores distinct sequels below 0.9", () => {
    expect(similarity("Dune", "Dune: Part Two")).toBeLessThan(0.9);
  });

  it("returns 0 when both strings are empty", () => {
    expect(similarity("", "")).toBe(0);
  });

  it("returns 1 for identical non-empty titles", () => {
    expect(similarity("Dune", "Dune")).toBe(1);
    expect(similarity("The Witcher 3", "the witcher 3")).toBe(1);
  });
});

describe("sameNumerals", () => {
  it("distinguishes different Roman numerals", () => {
    expect(sameNumerals("Final Fantasy VII", "Final Fantasy VIII")).toBe(false);
  });

  it("distinguishes different Arabic numerals", () => {
    expect(sameNumerals("Mass Effect 2", "Mass Effect 3")).toBe(false);
  });

  it("matches titles with no numerals regardless of spacing", () => {
    expect(sameNumerals("Shangri-La Frontier", "ShangriLa Frontier")).toBe(true);
  });
});
