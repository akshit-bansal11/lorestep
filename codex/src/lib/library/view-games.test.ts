import { describe, expect, it } from "vitest";
import type { Game, ViewId } from "@/types/library";
import { viewCounts, viewGames } from "./view-games";

function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: 1,
    platform: "steam",
    platformId: "1001",
    title: "Alpha Drift",
    installDir: "C:/Games/Alpha",
    sizeBytes: 1024,
    ...overrides,
  };
}

const ALL_VIEWS: readonly ViewId[] = ["all", "installed", "steam", "epic", "gog"];

describe("viewGames and viewCounts", () => {
  const steamInstalled = makeGame({ id: 1, platform: "steam", installDir: "C:/Games/One" });
  const steamUninstalled = makeGame({ id: 2, platform: "steam", installDir: null });
  const epicInstalled = makeGame({ id: 3, platform: "epic", installDir: "C:/Games/Three" });
  const gogUninstalled = makeGame({ id: 4, platform: "gog", installDir: null });
  const games = [steamInstalled, steamUninstalled, epicInstalled, gogUninstalled];

  it("keeps all games in the all view", () => {
    expect(viewGames(games, "all")).toEqual(games);
  });

  it("keeps only installed games in the installed view", () => {
    expect(viewGames(games, "installed")).toEqual([steamInstalled, epicInstalled]);
  });

  it("keeps both installed and uninstalled games for a platform view", () => {
    expect(viewGames(games, "steam")).toEqual([steamInstalled, steamUninstalled]);
    expect(viewGames(games, "epic")).toEqual([epicInstalled]);
    expect(viewGames(games, "gog")).toEqual([gogUninstalled]);
  });

  it("computes counts matching all views", () => {
    expect(viewCounts(games)).toEqual({
      all: 4,
      installed: 2,
      steam: 2,
      epic: 1,
      gog: 1,
    });
  });

  it.each(ALL_VIEWS)("keeps viewCounts[%s] equal to viewGames length", (view) => {
    const counts = viewCounts(games);
    expect(counts[view]).toBe(viewGames(games, view).length);
  });

  it("returns zero counts for an empty library", () => {
    expect(viewCounts([])).toEqual({
      all: 0,
      installed: 0,
      steam: 0,
      epic: 0,
      gog: 0,
    });
  });
});
