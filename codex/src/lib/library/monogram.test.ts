import { describe, expect, it } from "vitest";
import { monogram } from "./monogram";

describe("monogram", () => {
  it("takes the first letter of the first two words", () => {
    expect(monogram("The Witcher 3")).toBe("TW");
  });

  it("skips punctuation and keeps a single word to one letter", () => {
    expect(monogram("  -- Celeste!")).toBe("C");
    expect(monogram("Half-Life 2")).toBe("HL");
  });

  it("returns an empty string for a title with no letters or digits", () => {
    expect(monogram("—")).toBe("");
  });
});
