import { describe, expect, it } from "vitest";
import type { Franchise, Game } from "@/types/canon/canon";
import { toPaletteIndex } from "@/utils/canon/palette-index";
import { searchHits } from "@/utils/canon/search-hits";

function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: "witcher-3",
    order: 1,
    arc: "geralt",
    title: "The Witcher 3: Wild Hunt",
    year: 2015,
    version: "Complete Edition",
    platform: "PC, PS4",
    msrp: "$49.99",
    hours: 100,
    tier: "opt",
    starter: true,
    store: "pc",
    query: "witcher 3",
    storefront: "Steam",
    note: "Start here.",
    editions: [
      {
        name: "Complete Edition",
        year: 2016,
        platforms: "PC",
        recommended: true,
        note: "Includes DLC.",
      },
    ],
    ...overrides,
  };
}

const WITCHER: Franchise = {
  id: "witcher",
  name: "The Witcher",
  scope: "Mainline RPGs.",
  caveat: "Books come first.",
  arcs: [{ id: "geralt", name: "Geralt", blurb: "Trilogy." }],
  games: [makeGame()],
};

describe("toPaletteIndex", () => {
  it("keeps ids, names, titles, and years while dropping all other fields", () => {
    const index = toPaletteIndex([WITCHER]);

    expect(index).toEqual([
      {
        id: "witcher",
        name: "The Witcher",
        games: [
          {
            id: "witcher-3",
            title: "The Witcher 3: Wild Hunt",
            year: 2015,
          },
        ],
      },
    ]);
    expect(Object.keys(index[0] ?? {})).toEqual(["id", "name", "games"]);
    expect(Object.keys(index[0]?.games[0] ?? {})).toEqual(["id", "title", "year"]);
  });

  it("works directly with searchHits", () => {
    const index = toPaletteIndex([WITCHER]);

    const franchiseHits = searchHits("witcher", index, 10);
    expect(franchiseHits.map((hit) => [hit.kind, hit.id])).toEqual([
      ["franchise", "witcher"],
      ["game", "witcher-3"],
    ]);

    const gameHits = searchHits("wild hunt", index, 10);
    expect(gameHits).toEqual([
      {
        kind: "game",
        id: "witcher-3",
        franchiseId: "witcher",
        label: "The Witcher 3: Wild Hunt",
        sub: "The Witcher · 2015",
      },
    ]);
  });
});
