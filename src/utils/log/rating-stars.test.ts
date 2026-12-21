import { describe, expect, it } from "vitest";
import { RATING_STEPS, starFill, starSteps, starsText } from "@/utils/log/rating-stars";

describe("rating stars", () => {
  it("fills whole and half stars from the stored rating", () => {
    expect([1, 2, 3, 4, 5].map((star) => starFill(7, star))).toEqual([
      "full",
      "full",
      "full",
      "half",
      "empty",
    ]);
    expect([1, 2, 3, 4, 5].map((star) => starFill(null, star))).toEqual(Array(5).fill("empty"));
    expect([1, 2, 3, 4, 5].map((star) => starFill(10, star))).toEqual(Array(5).fill("full"));
  });

  it("maps a star to its half and whole ratings", () => {
    expect(starSteps(1)).toEqual([1, 2]);
    expect(starSteps(5)).toEqual([9, 10]);
    expect(RATING_STEPS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("words a rating", () => {
    expect(starsText(1)).toBe("0.5 stars");
    expect(starsText(2)).toBe("1 star");
    expect(starsText(7)).toBe("3.5 stars");
  });
});
