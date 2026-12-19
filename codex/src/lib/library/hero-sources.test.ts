import { describe, expect, it } from "vitest";
import type { Game } from "@/types/library";
import type { AssetUrl } from "@/types/library/art";
import { heroSources } from "./hero-sources";

const toUrl: AssetUrl = (path) => `asset://${path}`;

const GAME: Game = {
  id: 1,
  platform: "gog",
  platformId: "1207658924",
  title: "Alpha Drift",
  installDir: null,
  sizeBytes: null,
  rating: null,
  hidden: false,
  coverUrl: "https://g/cover.jpg",
  heroUrl: null,
  playMinutesTotal: 0,
  playMinutesToday: 0,
  isInstaller: false,
  customCoverPath: null,
  customCoverRev: null,
};

describe("heroSources", () => {
  it("uses the hero art sharp, then the cover blurred", () => {
    expect(heroSources({ ...GAME, heroUrl: "https://g/hero.jpg" }, toUrl)).toEqual([
      { url: "https://g/hero.jpg", blurred: false },
      { url: "https://g/cover.jpg", blurred: true },
    ]);
  });

  it("falls back to the blurred cover when there is no hero", () => {
    expect(heroSources(GAME, toUrl)).toEqual([{ url: "https://g/cover.jpg", blurred: true }]);
  });

  it("blurs the user's own cover first when there is no hero", () => {
    const game = { ...GAME, customCoverPath: "C:/c/1.png" };
    expect(heroSources(game, toUrl)).toEqual([
      { url: "asset://C:/c/1.png", blurred: true },
      { url: "https://g/cover.jpg", blurred: true },
    ]);
  });

  it("is empty when the game has no art at all", () => {
    expect(heroSources({ ...GAME, coverUrl: null }, toUrl)).toEqual([]);
  });
});
