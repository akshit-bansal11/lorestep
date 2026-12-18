import { describe, expect, it } from "vitest";
import type { Game } from "@/types/library";
import { coverSources } from "./cover-url";

const STEAM = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";

function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: 1,
    platform: "steam",
    platformId: "1001",
    title: "Alpha Drift",
    installDir: "C:/Games/Alpha",
    sizeBytes: 1024,
    rating: null,
    hidden: false,
    coverUrl: null,
    heroUrl: null,
    playMinutesTotal: 0,
    playMinutesToday: 0,
    ...overrides,
  };
}

describe("coverSources", () => {
  it("tries the Steam portrait capsule, then the Steam header, for numeric app ids", () => {
    expect(coverSources(makeGame({ platformId: "42070" }))).toEqual([
      `${STEAM}/42070/library_600x900.jpg`,
      `${STEAM}/42070/header.jpg`,
    ]);
  });

  it("puts the store's own cover first", () => {
    const game = makeGame({ platformId: "42070", coverUrl: "https://cdn.example/cover.jpg" });
    expect(coverSources(game)[0]).toBe("https://cdn.example/cover.jpg");
    expect(coverSources(game)).toHaveLength(3);
  });

  it("does not list the same URL twice", () => {
    const own = `${STEAM}/42070/library_600x900.jpg`;
    expect(coverSources(makeGame({ platformId: "42070", coverUrl: own }))).toEqual([
      own,
      `${STEAM}/42070/header.jpg`,
    ]);
  });

  it("has no Steam fallback for non-numeric or empty Steam ids", () => {
    expect(coverSources(makeGame({ platformId: "app-42" }))).toEqual([]);
    expect(coverSources(makeGame({ platformId: "" }))).toEqual([]);
  });

  it("uses only the store cover for Epic and GOG", () => {
    expect(coverSources(makeGame({ platform: "epic", platformId: "12345" }))).toEqual([]);
    expect(
      coverSources(makeGame({ platform: "gog", platformId: "1", coverUrl: "https://g/c.jpg" })),
    ).toEqual(["https://g/c.jpg"]);
  });
});
