import { describe, expect, it } from "vitest";
import type { Game } from "@/types/library";
import type { AssetUrl } from "@/types/library/art";
import { coverSources } from "./cover-url";

const STEAM = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";
const toUrl: AssetUrl = (path, rev) => `asset://${path}?v=${rev}`;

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
    isInstaller: false,
    customCoverPath: null,
    customCoverRev: null,
    ...overrides,
  };
}

function sources(overrides: Partial<Game> = {}): string[] {
  return coverSources(makeGame(overrides), toUrl);
}

describe("coverSources", () => {
  it("tries the Steam portrait capsule, then the Steam header, for numeric app ids", () => {
    expect(sources({ platformId: "42070" })).toEqual([
      `${STEAM}/42070/library_600x900.jpg`,
      `${STEAM}/42070/header.jpg`,
    ]);
  });

  it("puts the store's own cover first", () => {
    const list = sources({ platformId: "42070", coverUrl: "https://cdn.example/cover.jpg" });
    expect(list[0]).toBe("https://cdn.example/cover.jpg");
    expect(list).toHaveLength(3);
  });

  it("does not list the same URL twice", () => {
    const own = `${STEAM}/42070/library_600x900.jpg`;
    expect(sources({ platformId: "42070", coverUrl: own })).toEqual([
      own,
      `${STEAM}/42070/header.jpg`,
    ]);
  });

  it("has no Steam fallback for non-numeric or empty Steam ids", () => {
    expect(sources({ platformId: "app-42" })).toEqual([]);
    expect(sources({ platformId: "" })).toEqual([]);
  });

  it("uses only the store cover for Epic and GOG", () => {
    expect(sources({ platform: "epic", platformId: "12345" })).toEqual([]);
    expect(sources({ platform: "gog", platformId: "1", coverUrl: "https://g/c.jpg" })).toEqual([
      "https://g/c.jpg",
    ]);
  });

  it("puts the user's own cover before the store cover and every fallback", () => {
    const list = sources({
      platformId: "42070",
      coverUrl: "https://cdn.example/cover.jpg",
      customCoverPath: "C:/covers/1.png",
      customCoverRev: 99,
    });
    expect(list).toEqual([
      "asset://C:/covers/1.png?v=99",
      "https://cdn.example/cover.jpg",
      `${STEAM}/42070/library_600x900.jpg`,
      `${STEAM}/42070/header.jpg`,
    ]);
  });

  it("shows only the user's cover for a hand-added game", () => {
    const own = { platform: "custom", platformId: "abc" } as const;
    const list = sources({ ...own, customCoverPath: "C:/c/2.jpg" });
    expect(list).toEqual(["asset://C:/c/2.jpg?v=null"]);
    expect(sources(own)).toEqual([]);
  });
});
