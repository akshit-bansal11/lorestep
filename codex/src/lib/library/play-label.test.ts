import { describe, expect, it } from "vitest";
import type { Game } from "@/types/library";
import { playLabel } from "./play-label";

const GAME: Game = {
  id: 1,
  platform: "custom",
  platformId: "abc",
  title: "Setup",
  installDir: "C:/Tools",
  sizeBytes: null,
  rating: null,
  hidden: false,
  coverUrl: null,
  heroUrl: null,
  playMinutesTotal: 0,
  playMinutesToday: 0,
  isInstaller: true,
  customCoverPath: null,
  customCoverRev: null,
};

describe("playLabel", () => {
  it("offers Run installer for a hand-added .msi", () => {
    expect(playLabel(GAME)).toBe("Run installer");
  });

  it("says Play for every other game", () => {
    expect(playLabel({ ...GAME, isInstaller: false })).toBe("Play");
  });
});
