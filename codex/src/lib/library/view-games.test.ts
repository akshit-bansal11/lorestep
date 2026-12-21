import { describe, expect, it } from "vitest";
import type { Membership } from "@/types/folders";
import type { Game, ViewId } from "@/types/library";
import { folderCounts, folderGames, viewCounts, viewGames } from "./view-games";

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

function makeMembership(overrides: Partial<Membership> = {}): Membership {
  return {
    folderId: 10,
    gameId: 1,
    ...overrides,
  };
}

const ALL_VIEWS: readonly ViewId[] = [
  "all",
  "installed",
  "hidden",
  "steam",
  "epic",
  "gog",
  "ubisoft",
  "ea",
  "battlenet",
  "xbox",
  "amazon",
  "itch",
  "custom",
];

describe("viewGames and viewCounts", () => {
  const steamInstalled = makeGame({ id: 1, platform: "steam", installDir: "C:/Games/One" });
  const steamUninstalled = makeGame({ id: 2, platform: "steam", installDir: null });
  const epicInstalled = makeGame({ id: 3, platform: "epic", installDir: "C:/Games/Three" });
  const gogUninstalled = makeGame({ id: 4, platform: "gog", installDir: null });
  const hiddenSteam = makeGame({
    id: 5,
    platform: "steam",
    installDir: "C:/Games/Five",
    hidden: true,
  });
  const hiddenEpic = makeGame({ id: 6, platform: "epic", installDir: null, hidden: true });
  const games = [
    steamInstalled,
    steamUninstalled,
    epicInstalled,
    gogUninstalled,
    hiddenSteam,
    hiddenEpic,
  ];

  it("keeps non-hidden games in the all view", () => {
    expect(viewGames(games, "all")).toEqual([
      steamInstalled,
      steamUninstalled,
      epicInstalled,
      gogUninstalled,
    ]);
  });

  it("keeps only non-hidden installed games in the installed view", () => {
    expect(viewGames(games, "installed")).toEqual([steamInstalled, epicInstalled]);
  });

  it("keeps non-hidden installed and uninstalled games for a platform view", () => {
    expect(viewGames(games, "steam")).toEqual([steamInstalled, steamUninstalled]);
    expect(viewGames(games, "epic")).toEqual([epicInstalled]);
    expect(viewGames(games, "gog")).toEqual([gogUninstalled]);
  });

  it("keeps only hidden games in the hidden view", () => {
    expect(viewGames(games, "hidden")).toEqual([hiddenSteam, hiddenEpic]);
  });

  it("computes counts matching all views", () => {
    expect(viewCounts(games)).toEqual({
      all: 4,
      installed: 2,
      hidden: 2,
      steam: 2,
      epic: 1,
      gog: 1,
      ubisoft: 0,
      ea: 0,
      battlenet: 0,
      xbox: 0,
      amazon: 0,
      itch: 0,
      custom: 0,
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
      hidden: 0,
      steam: 0,
      epic: 0,
      gog: 0,
      ubisoft: 0,
      ea: 0,
      battlenet: 0,
      xbox: 0,
      amazon: 0,
      itch: 0,
      custom: 0,
    });
  });
});

describe("folderGames and folderCounts", () => {
  const first = makeGame({ id: 1, title: "First" });
  const second = makeGame({ id: 2, title: "Second" });
  const hidden = makeGame({ id: 3, title: "Third", hidden: true });
  const nonMember = makeGame({ id: 4, title: "Fourth" });
  const games = [first, second, hidden, nonMember];
  const memberships = [
    makeMembership({ folderId: 10, gameId: 2 }),
    makeMembership({ folderId: 10, gameId: 1 }),
    makeMembership({ folderId: 10, gameId: 3 }),
    makeMembership({ folderId: 20, gameId: 3 }),
  ];

  it("returns non-hidden members of the folder in input order", () => {
    expect(folderGames(games, memberships, 10)).toEqual([first, second]);
  });

  it("returns an empty array when a folder has only hidden or no members", () => {
    expect(folderGames(games, memberships, 20)).toEqual([]);
    expect(folderGames(games, memberships, 99)).toEqual([]);
  });

  it("counts non-hidden members per folder and omits folders with none", () => {
    expect(folderCounts(games, memberships)).toEqual({ 10: 2 });
  });
});
