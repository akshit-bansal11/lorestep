import { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GAME_PUSH_ATTEMPTS } from "@/constants/sync/game-sync";
import { pushGameMarks } from "@/services/sync/push-games";
import type { GameMark } from "@/types/sync/game-sync";

// Each `select` answers the next queued result and `where` records its condition. Writes are
// inert builders; `batch` records what it was handed and rejects while `batchErrors` has entries.
const state = vi.hoisted(() => {
  const results: unknown[][] = [];
  const where: unknown[] = [];
  const batches: unknown[][] = [];
  const batchErrors: unknown[] = [];
  return { results, where, batches, batchErrors };
});

const { resolveStoreGames } = vi.hoisted(() => ({ resolveStoreGames: vi.fn() }));
vi.mock("@/services/sync/resolve-store-games", () => ({ resolveStoreGames }));

vi.mock("@/lib/db/client", () => {
  function chain(rows: unknown): unknown {
    const next = () => chain(rows);
    return Object.assign(Promise.resolve(rows), {
      from: next,
      values: next,
      set: next,
      orderBy: next,
      onConflictDoUpdate: next,
      where: (condition: unknown) => {
        state.where.push(condition);
        return next();
      },
    });
  }
  return {
    db: () => ({
      select: () => chain(state.results.shift() ?? []),
      insert: () => chain([]),
      update: () => chain([]),
      delete: () => chain([]),
      batch: (items: unknown[]) => {
        state.batches.push(items);
        const error = state.batchErrors.shift();
        return error === undefined ? Promise.resolve([]) : Promise.reject(error);
      },
    }),
  };
});

const USER = "user-a";
const ENTRY = "00000000-0000-4000-8000-00000000000a";
const RACE = Object.assign(new Error("duplicate key"), { code: "23505" });

const mark = (over: Partial<GameMark> = {}): GameMark => ({
  kind: "game",
  platform: "steam",
  platformId: "620",
  title: "Portal 2",
  at: Date.now() - 1000,
  ...over,
});

const params = (condition: unknown) => {
  if (!(condition instanceof SQL)) throw new Error("expected SQL");
  return new PgDialect().sqlToQuery(condition).params;
};

beforeEach(() => {
  vi.clearAllMocks();
  state.results = [];
  state.where = [];
  state.batches = [];
  state.batchErrors = [];
  resolveStoreGames.mockReset();
  resolveStoreGames.mockResolvedValue({ games: new Map(), failed: false });
});

describe("pushGameMarks", () => {
  it("scopes every read to the caller, asks IGDB once and writes in one batch", async () => {
    state.results = [[], [], [{ live: 3 }]];
    const outcome = await pushGameMarks(USER, [mark(), mark({ platformId: "730", title: "CS" })]);

    expect(outcome.applied).toBe(2);
    expect(resolveStoreGames).toHaveBeenCalledTimes(1);
    expect(resolveStoreGames.mock.calls[0]?.[0]).toHaveLength(2);
    expect(state.where.slice(0, 3).every((where) => params(where).includes(USER))).toBe(true);
    expect(state.batches).toHaveLength(1);
    // Two creates and two links.
    expect(state.batches[0]).toHaveLength(4);
  });

  const row = { platform: "steam", platformId: "620", entryId: ENTRY, updatedAt: new Date(0) };

  it("does not ask IGDB for a game whose linked entry already has a game id", async () => {
    state.results = [[row], [{ id: ENTRY }], []];
    await pushGameMarks(USER, [mark({ status: "completed" })]);

    expect(resolveStoreGames.mock.calls[0]?.[0]).toEqual([]);
  });

  it("asks IGDB again for a linked game whose entry is deleted or has no game id", async () => {
    state.results = [[row], [], []];
    await pushGameMarks(USER, [mark({ status: "completed" })]);

    expect(resolveStoreGames.mock.calls[0]?.[0]).toHaveLength(1);
  });

  it("reads the links of title-matched entries, so another edition is not taken", async () => {
    const found = {
      id: ENTRY,
      titleNorm: "portal 2",
      gameId: null,
      createdAt: new Date(0),
      status: null,
      statusAt: null,
      rating: null,
      ratingAt: null,
      progress: {},
      playMinutesAt: null,
      notes: "",
      shelf: "own",
      device: null,
      storefront: "steam",
    };
    const other = { platform: "steam", platformId: "999", entryId: ENTRY, updatedAt: new Date(0) };
    state.results = [[], [found], [other], [{ live: 0 }]];
    const outcome = await pushGameMarks(USER, [mark()]);

    expect(outcome.applied).toBe(1);
    // A new entry and its link, not a link to the other edition.
    expect(state.batches[0]).toHaveLength(2);
  });

  it("plans again from fresh state when another device wins the race", async () => {
    state.batchErrors = [RACE];
    state.results = [[], [], [{ live: 0 }], [], [], [{ live: 0 }]];
    const outcome = await pushGameMarks(USER, [mark()]);

    expect(outcome.applied).toBe(1);
    expect(state.batches).toHaveLength(2);
    expect(resolveStoreGames).toHaveBeenCalledTimes(1);
  });

  it("gives up with 409 after repeated races and rethrows any other error at once", async () => {
    state.batchErrors = Array.from({ length: GAME_PUSH_ATTEMPTS }, () => RACE);
    await expect(pushGameMarks(USER, [mark()])).rejects.toMatchObject({
      status: 409,
      code: "conflict",
    });
    expect(state.batches).toHaveLength(GAME_PUSH_ATTEMPTS);

    state.batches = [];
    state.batchErrors = [new Error("boom")];
    await expect(pushGameMarks(USER, [mark()])).rejects.toThrow("boom");
    expect(state.batches).toHaveLength(1);
  });
});

describe("pushGameMarks when IGDB fails", () => {
  it("still pushes, treating every game as unresolved", async () => {
    resolveStoreGames.mockResolvedValue({ games: new Map(), failed: true });
    state.results = [[], [], [{ live: 0 }]];

    const outcome = await pushGameMarks(USER, [mark()]);

    expect(outcome.applied).toBe(1);
    expect(state.batches).toHaveLength(1);
  });
});
