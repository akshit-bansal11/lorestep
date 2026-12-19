import { describe, expect, it } from "vitest";
import { formatScore } from "./format-score";

describe("formatScore", () => {
  it("names a known source and keeps one decimal", () => {
    expect(formatScore(91.54, "igdb", "en-US")).toBe("91.5 (IGDB)");
  });

  it("shows an unknown source as sent, and none when absent", () => {
    expect(formatScore(80, "fixture-site", "en-US")).toBe("80 (fixture-site)");
    expect(formatScore(7, null, "en-US")).toBe("7");
  });
});
