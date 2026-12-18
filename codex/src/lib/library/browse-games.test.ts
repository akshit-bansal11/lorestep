import { describe, expect, it } from "vitest";
import type { Membership } from "@/types/folders";
import type { Game } from "@/types/library";
import { browseGames } from "./browse-games";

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

describe("browseGames", () => {
  const hades = makeGame({ id: 1, title: "Hades", rating: 10 });
  const celeste = makeGame({ id: 2, title: "Celeste", rating: 8, platform: "epic" });
  const hiddenHades = makeGame({ id: 3, title: "Hades II", rating: 9, hidden: true });
  const games = [hades, celeste, hiddenHades];
  const memberships = [
    makeMembership({ folderId: 10, gameId: 1 }),
    makeMembership({ folderId: 10, gameId: 2 }),
    makeMembership({ folderId: 10, gameId: 3 }),
  ];

  it("filters smart views, searches, and sorts while excluding hidden games", () => {
    expect(
      browseGames(games, memberships, { kind: "smart", id: "all" }, "", {
        column: "title",
        direction: "asc",
      }),
    ).toEqual([celeste, hades]);

    expect(
      browseGames(games, memberships, { kind: "smart", id: "all" }, "hades", {
        column: "rating",
        direction: "desc",
      }),
    ).toEqual([hades]);
  });

  it("shows hidden games only in the hidden view", () => {
    expect(
      browseGames(games, memberships, { kind: "smart", id: "hidden" }, "", {
        column: "title",
        direction: "asc",
      }),
    ).toEqual([hiddenHades]);
  });

  it("filters folder views, excludes hidden members, searches, and sorts", () => {
    expect(
      browseGames(games, memberships, { kind: "folder", id: 10 }, "", {
        column: "rating",
        direction: "asc",
      }),
    ).toEqual([celeste, hades]);

    expect(
      browseGames(games, memberships, { kind: "folder", id: 10 }, "epic", {
        column: "title",
        direction: "asc",
      }),
    ).toEqual([celeste]);
  });
});
