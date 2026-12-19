import { describe, expect, it } from "vitest";
import type { Game } from "@/types/library";
import type { SortColumn } from "@/types/library/browse";
import { nextSort, sortByColumn } from "./sort-by-column";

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

describe("sortByColumn", () => {
  it("sorts title in both directions and breaks ties by id ascending", () => {
    const secondId = makeGame({ id: 20, title: "alpha" });
    const firstId = makeGame({ id: 5, title: "Alpha" });
    const game2 = makeGame({ id: 2, title: "Game 2" });
    const game10 = makeGame({ id: 1, title: "Game 10" });
    const input = [game10, secondId, game2, firstId];
    const snapshot = [...input];

    const asc = sortByColumn(input, { column: "title", direction: "asc" });
    const desc = sortByColumn(input, { column: "title", direction: "desc" });

    expect(asc).toEqual([firstId, secondId, game2, game10]);
    expect(desc).toEqual([game10, game2, firstId, secondId]);
    expect(asc).not.toBe(input);
    expect(input).toEqual(snapshot);
  });

  it("sorts platform by label text in both directions and keeps title tie-break ascending", () => {
    const epicB = makeGame({ id: 1, platform: "epic", title: "Bravo" });
    const epicA = makeGame({ id: 2, platform: "epic", title: "Alpha" });
    const gog = makeGame({ id: 3, platform: "gog", title: "Delta" });
    const steam = makeGame({ id: 4, platform: "steam", title: "Charlie" });
    const games = [steam, epicB, gog, epicA];

    expect(sortByColumn(games, { column: "platform", direction: "asc" })).toEqual([
      epicA,
      epicB,
      gog,
      steam,
    ]);
    expect(sortByColumn(games, { column: "platform", direction: "desc" })).toEqual([
      steam,
      gog,
      epicA,
      epicB,
    ]);
  });

  it("sorts rating with null last in both directions and breaks ties by title then id", () => {
    const unratedZ = makeGame({ id: 1, title: "Zeta", rating: null });
    const unratedA = makeGame({ id: 2, title: "Alpha", rating: null });
    const low = makeGame({ id: 3, title: "Low", rating: 4 });
    const highB = makeGame({ id: 20, title: "Same", rating: 10 });
    const highA = makeGame({ id: 10, title: "Same", rating: 10 });
    const games = [unratedZ, low, highB, unratedA, highA];

    expect(sortByColumn(games, { column: "rating", direction: "asc" })).toEqual([
      low,
      highA,
      highB,
      unratedA,
      unratedZ,
    ]);
    expect(sortByColumn(games, { column: "rating", direction: "desc" })).toEqual([
      highA,
      highB,
      low,
      unratedA,
      unratedZ,
    ]);
  });

  it("sorts size with null last in both directions and breaks ties by title then id", () => {
    const unknownB = makeGame({ id: 9, title: "Beta", sizeBytes: null });
    const unknownA = makeGame({ id: 8, title: "Alpha", sizeBytes: null });
    const small = makeGame({ id: 1, title: "Small", sizeBytes: 500 });
    const large = makeGame({ id: 2, title: "Large", sizeBytes: 2000 });
    const games = [unknownB, large, unknownA, small];

    expect(sortByColumn(games, { column: "size", direction: "asc" })).toEqual([
      small,
      large,
      unknownA,
      unknownB,
    ]);
    expect(sortByColumn(games, { column: "size", direction: "desc" })).toEqual([
      large,
      small,
      unknownA,
      unknownB,
    ]);
  });

  it("sorts installed first for asc and reverses for desc", () => {
    const installedB = makeGame({ id: 1, title: "Bravo", installDir: "C:/B" });
    const installedA = makeGame({ id: 2, title: "Alpha", installDir: "C:/A" });
    const uninstalled = makeGame({ id: 3, title: "Charlie", installDir: null });
    const games = [uninstalled, installedB, installedA];

    expect(sortByColumn(games, { column: "installed", direction: "asc" })).toEqual([
      installedA,
      installedB,
      uninstalled,
    ]);
    expect(sortByColumn(games, { column: "installed", direction: "desc" })).toEqual([
      uninstalled,
      installedA,
      installedB,
    ]);
  });
});

describe("nextSort", () => {
  it.each<{ column: SortColumn; expected: "asc" | "desc" }>([
    { column: "title", expected: "asc" },
    { column: "platform", expected: "asc" },
    { column: "installed", expected: "asc" },
    { column: "rating", expected: "desc" },
    { column: "size", expected: "desc" },
  ])("starts $column at $expected when switching columns", ({ column, expected }) => {
    const initialColumn: SortColumn = column === "title" ? "platform" : "title";
    expect(nextSort({ column: initialColumn, direction: "asc" }, column)).toEqual({
      column,
      direction: expected,
    });
  });

  it("flips direction when selecting the active column", () => {
    expect(nextSort({ column: "rating", direction: "desc" }, "rating")).toEqual({
      column: "rating",
      direction: "asc",
    });
    expect(nextSort({ column: "title", direction: "asc" }, "title")).toEqual({
      column: "title",
      direction: "desc",
    });
  });
});
