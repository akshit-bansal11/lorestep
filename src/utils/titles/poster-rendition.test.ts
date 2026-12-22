import { describe, expect, it } from "vitest";
import { posterRendition } from "@/utils/titles/poster-rendition";

describe("posterRendition", () => {
  it("asks TMDB and IGDB for a small rendition", () => {
    expect(posterRendition("https://image.tmdb.org/t/p/w500/a.jpg", "row")).toBe(
      "https://image.tmdb.org/t/p/w92/a.jpg",
    );
    expect(
      posterRendition("https://images.igdb.com/igdb/image/upload/t_cover_big/b.jpg", "collage"),
    ).toBe("https://images.igdb.com/igdb/image/upload/t_cover_small_2x/b.jpg");
  });

  it("leaves an unknown host alone", () => {
    expect(posterRendition("https://m.media-amazon.com/a.jpg", "card")).toBeNull();
  });
});
