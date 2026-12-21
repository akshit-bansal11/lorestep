import { describe, expect, it } from "vitest";
import { progressTotal } from "@/utils/log/progress-total";

describe("progressTotal", () => {
  it("reads episodes for anime and series, chapters for manga", () => {
    const data = { episodeCount: 22, chapterCount: 180 };
    expect(progressTotal("anime", data)).toBe(22);
    expect(progressTotal("series", data)).toBe(22);
    expect(progressTotal("manga", data)).toBe(180);
  });

  it("has none for games, movies without a count, or no metadata", () => {
    expect(progressTotal("game", { episodeCount: 5 })).toBeNull();
    expect(progressTotal("anime", { episodeCount: null })).toBeNull();
    expect(progressTotal("anime", { episodeCount: 0 })).toBeNull();
    expect(progressTotal("anime", null)).toBeNull();
  });
});
