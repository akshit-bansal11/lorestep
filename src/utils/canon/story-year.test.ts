import { describe, expect, it } from "vitest";
import { setIn, sortYear } from "@/utils/canon/story-year";

describe("sortYear", () => {
  it("takes the first year of the story year, BC as negative", () => {
    expect(sortYear({ id: "x", chronologicalYear: "1260 BC–1896", year: 2025 })).toBe(-1260);
    expect(sortYear({ id: "x", chronologicalYear: "1943–1945", year: 2011 })).toBe(1943);
    expect(sortYear({ id: "x", chronologicalYear: "1931 onward", year: 2020 })).toBe(1931);
  });

  it("falls back to the release year", () => {
    expect(
      sortYear({ id: "x", chronologicalYear: "Outside the Sacred Timeline", year: 2021 }),
    ).toBe(2021);
    expect(sortYear({ id: "x", chronologicalYear: null, year: null })).toBeNull();
  });
});

describe("setIn", () => {
  it("prefixes years only", () => {
    expect(setIn("1946")).toBe("Set in 1946");
    expect(setIn("TA 2941")).toBe("Set in TA 2941");
    expect(setIn("Second Age")).toBe("Second Age");
  });
});
