import { describe, expect, it } from "vitest";
import type { Game } from "@/types/library";
import { searchGames } from "./search-games";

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

describe("searchGames", () => {
  it("matches by title case-insensitively", () => {
    const alpha = makeGame({ id: 1, title: "Alpha Drift" });
    const beta = makeGame({ id: 2, title: "Beta Quest" });

    expect(searchGames([alpha, beta], "DRIFT")).toEqual([alpha]);
  });

  it("matches by platform label", () => {
    const steam = makeGame({ id: 1, platform: "steam", title: "Cinder Vale" });
    const epic = makeGame({ id: 2, platform: "epic", title: "Iron Harbor" });
    const gog = makeGame({ id: 3, platform: "gog", title: "Solaris Run" });

    expect(searchGames([steam, epic, gog], "epic")).toEqual([epic]);
    expect(searchGames([steam, epic, gog], "GOG")).toEqual([gog]);
  });

  it("folds accents when matching", () => {
    const accented = makeGame({ id: 1, title: "Pokémon" });
    const plain = makeGame({ id: 2, title: "Cinder Vale" });

    expect(searchGames([accented, plain], "pokemon")).toEqual([accented]);
  });

  it("requires every whitespace-separated term to match title or platform", () => {
    const alphaSteam = makeGame({ id: 1, platform: "steam", title: "Alpha Drift" });
    const alphaEpic = makeGame({ id: 2, platform: "epic", title: "Alpha Drift" });
    const betaSteam = makeGame({ id: 3, platform: "steam", title: "Beta Quest" });

    expect(searchGames([alphaSteam, alphaEpic, betaSteam], "  alpha   steam ")).toEqual([
      alphaSteam,
    ]);
  });

  it("returns the same array reference for an empty or whitespace query", () => {
    const games = [makeGame({ id: 1 }), makeGame({ id: 2, title: "Beta Quest" })];

    expect(searchGames(games, "")).toBe(games);
    expect(searchGames(games, "   ")).toBe(games);
  });

  it("returns an empty array when nothing matches", () => {
    const games = [makeGame({ id: 1, title: "Alpha Drift" })];

    expect(searchGames(games, "missing")).toEqual([]);
  });
});
