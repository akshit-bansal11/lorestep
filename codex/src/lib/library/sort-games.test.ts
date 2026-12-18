import { describe, expect, it } from "vitest";
import type { Game } from "@/types/library";
import { sortGames } from "./sort-games";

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

describe("sortGames", () => {
  it("sorts titles in natural numeric order", () => {
    const game10 = makeGame({ id: 1, title: "Game 10" });
    const game2 = makeGame({ id: 2, title: "Game 2" });
    const game1 = makeGame({ id: 3, title: "Game 1" });

    expect(sortGames([game10, game2, game1])).toEqual([game1, game2, game10]);
  });

  it("sorts case-insensitively and breaks title ties by id", () => {
    const secondId = makeGame({ id: 20, title: "alpha" });
    const firstId = makeGame({ id: 5, title: "Alpha" });
    const beta = makeGame({ id: 1, title: "beta" });

    expect(sortGames([beta, secondId, firstId])).toEqual([firstId, secondId, beta]);
  });

  it("returns a new array without mutating the input", () => {
    const input = [makeGame({ id: 2, title: "Zeta" }), makeGame({ id: 1, title: "Alpha" })];
    const snapshot = [...input];
    const sorted = sortGames(input);

    expect(sorted).not.toBe(input);
    expect(input).toEqual(snapshot);
  });
});
