import { describe, expect, it } from "vitest";
import { mergePosters } from "@/utils/titles/merge-posters";

describe("mergePosters", () => {
  it("keeps the old URL when a lookup fails, and reports it", () => {
    const result = mergePosters({ "igdb:1": "old" }, ["igdb:1", "igdb:2"], new Map());

    expect(result).toEqual({ posters: { "igdb:1": "old" }, failed: ["igdb:1", "igdb:2"] });
  });

  it("refreshes URLs, records none, and never writes null over a URL", () => {
    const looked = new Map([
      ["igdb:1", "new"],
      ["igdb:2", null],
      ["igdb:3", null],
    ]);
    const result = mergePosters(
      { "igdb:1": "old", "igdb:2": "kept", "igdb:9": "unused" },
      ["igdb:1", "igdb:2", "igdb:3"],
      looked,
    );

    expect(result).toEqual({
      posters: { "igdb:1": "new", "igdb:2": "kept", "igdb:3": null },
      failed: [],
    });
  });
});
