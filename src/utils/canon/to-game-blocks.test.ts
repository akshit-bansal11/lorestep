import { describe, expect, it } from "vitest";
import type { Franchise, Game } from "@/types/canon/canon";
import { toGameBlocks } from "@/utils/canon/to-game-blocks";

function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: "witcher-1",
    order: 1,
    title: "The Witcher",
    year: 2007,
    version: "Enhanced Edition",
    platform: "PC",
    msrp: "$9.99",
    hours: 35,
    tier: "core",
    starter: false,
    store: "pc",
    query: "witcher",
    storefront: "Steam",
    note: "Start of the trilogy.",
    editions: [],
    ...overrides,
  };
}

function makeFranchise(games: Game[], arcs?: Franchise["arcs"]): Franchise {
  return {
    id: "witcher",
    name: "The Witcher",
    scope: "",
    caveat: "",
    arcs,
    games,
  };
}

describe("toGameBlocks", () => {
  it("gives one untitled block when the franchise has no arcs and sorts by order", () => {
    const franchise = makeFranchise([
      makeGame({ id: "second", order: 2, title: "Second" }),
      makeGame({ id: "first", order: 1, title: "First" }),
    ]);

    const blocks = toGameBlocks(franchise);

    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({
      id: "other",
      title: null,
      blurb: "",
      collapsed: false,
      restart: true,
    });
    expect(blocks[0]?.rows.map((row) => row.id)).toEqual(["first", "second"]);
  });

  it("gives one block per arc in declared order", () => {
    const franchise = makeFranchise(
      [
        makeGame({ id: "g2", order: 2, arc: "second" }),
        makeGame({ id: "g1", order: 1, arc: "first" }),
      ],
      [
        { id: "first", name: "First Arc", blurb: "Part one." },
        { id: "second", name: "Second Arc", blurb: "Part two." },
      ],
    );

    const blocks = toGameBlocks(franchise);

    expect(blocks.map((block) => [block.id, block.title, block.blurb])).toEqual([
      ["first", "First Arc", "Part one."],
      ["second", "Second Arc", "Part two."],
    ]);
    expect(blocks.every((block) => block.collapsed === false && block.restart === true)).toBe(true);
  });

  it("puts games lacking an arc in a trailing untitled block", () => {
    const franchise = makeFranchise(
      [makeGame({ id: "g1", order: 1, arc: "first" }), makeGame({ id: "loose", order: 2 })],
      [{ id: "first", name: "First Arc", blurb: "" }],
    );

    const blocks = toGameBlocks(franchise);

    expect(blocks).toHaveLength(2);
    expect(blocks[1]).toMatchObject({
      id: "other",
      title: null,
      blurb: "",
      collapsed: false,
      restart: true,
    });
    expect(blocks[1]?.rows.map((row) => row.id)).toEqual(["loose"]);
  });

  it("omits null hours, empty version, and core tier from bits, and keeps optional flags", () => {
    const franchise = makeFranchise([
      makeGame({
        id: "core-null-hours",
        order: 1,
        hours: null,
        version: "",
        tier: "core",
        starter: false,
      }),
      makeGame({
        id: "opt-starter",
        order: 2,
        hours: 100,
        version: "Complete Edition",
        tier: "opt",
        starter: true,
      }),
    ]);

    const blocks = toGameBlocks(franchise);
    const first = blocks[0]?.rows[0];
    const second = blocks[0]?.rows[1];

    expect(first?.bits).toEqual([
      ["year", "2007"],
      ["platform", "PC"],
    ]);
    expect(second?.bits).toEqual([
      ["year", "2007"],
      ["platform", "PC"],
      ["version", "Best: Complete Edition"],
      ["hours", "100h"],
      ["tier", "Optional"],
      ["starter", "Start here"],
    ]);
  });

  it("sets row id to game id and carries gameId in log", () => {
    const franchise = makeFranchise([
      makeGame({
        id: "witcher-3",
        title: "The Witcher 3: Wild Hunt",
        year: 2015,
        note: "Start here.",
      }),
    ]);

    const blocks = toGameBlocks(franchise, { "witcher-3": "A hunter rides." });
    const row = blocks[0]?.rows[0];

    expect(row).not.toHaveProperty("note");
    expect(row).toMatchObject({
      id: "witcher-3",
      kind: "title",
      title: "The Witcher 3: Wild Hunt",
      synopsis: "A hunter rides.",
      log: {
        title: "The Witcher 3: Wild Hunt",
        year: 2015,
        kind: "game",
        kindChoices: ["game"],
        gameId: "witcher-3",
      },
    });
  });
});

describe("toGameBlocks with a game in two storylines", () => {
  const franchise = makeFranchise(
    [
      makeGame({ id: "revelations", order: 1, arc: "desmond" }),
      makeGame({ id: "ac-assassins-creed-iii", order: 2, arc: "kenway" }),
    ],
    [
      { id: "desmond", name: "The Desmond Saga", blurb: "" },
      { id: "kenway", name: "The Kenway Line", blurb: "" },
    ],
  );

  it("lists AC III last in Desmond and keeps its Kenway row", () => {
    const [desmond, kenway] = toGameBlocks(franchise);

    expect(desmond?.rows.map((row) => row.sourceId ?? row.id)).toEqual([
      "revelations",
      "ac-assassins-creed-iii",
    ]);
    expect(kenway?.rows.map((row) => row.id)).toEqual(["ac-assassins-creed-iii"]);
  });

  it("is still one game, under unique row ids", () => {
    const rows = toGameBlocks(franchise).flatMap((block) => block.rows);

    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    expect(new Set(rows.map((row) => row.log?.gameId)).size).toBe(franchise.games.length);
  });
});
