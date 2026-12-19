import { isNotNull, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db/client";
import { games } from "@/lib/db/schema";
import { gameMarkSchema } from "@/schemas/sync/push";
import { pullChanges } from "@/services/sync/pull";
import { pushGameMarks } from "@/services/sync/push-games";
import type { GameMark } from "@/types/sync/game-sync";

const { resolveStoreGames } = vi.hoisted(() => ({ resolveStoreGames: vi.fn() }));
vi.mock("@/services/sync/resolve-store-games", () => ({ resolveStoreGames }));

const T0 = Date.UTC(2026, 10, 1);

const mark = (platform: string, platformId: string, title: string, rest = {}): GameMark =>
  gameMarkSchema.parse({ kind: "game", platform, platformId, title, at: T0, ...rest });

/**
 * The sync statements against real Postgres (the CI Neon branch, migrated and seeded), which the
 * mocked tests cannot prove. Runs only where DATABASE_URL is set: the browser-test job in CI.
 */
describe.skipIf(!process.env.DATABASE_URL)("game sync on Postgres", () => {
  let userId: string;

  const pull = async () =>
    (await pullChanges(userId, { kinds: ["game"], limit: 200 })).changes.filter((c) => !c.deleted);

  beforeAll(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  beforeEach(async () => {
    await removeUser();
    userId = crypto.randomUUID();
    resolveStoreGames.mockReset();
    resolveStoreGames.mockResolvedValue({ games: new Map(), failed: false });
    await db().execute(sql`
      INSERT INTO neon_auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
      VALUES (${userId}::uuid, 'Sync test', ${`sync-${userId}@example.com`}, false, now(), now())`);
  });

  async function removeUser() {
    if (userId === undefined) return;
    await db().execute(sql`DELETE FROM neon_auth."user" WHERE id = ${userId}::uuid`);
  }

  afterAll(removeUser);

  it("creates, links and updates a game, each field on its own clock", async () => {
    const created = await pushGameMarks(userId, [
      mark("amazon", "amzn1.adg.product.db-1", "Db Fixture One", { playMinutes: 120_000 }),
      mark("xbox", "Studio.Db_x1!App", "Db Fixture Two", { installed: true }),
    ]);
    expect(created.results).toHaveLength(2);

    await pushGameMarks(userId, [
      mark("amazon", "amzn1.adg.product.db-1", "Db Fixture One", { rating: 8, at: T0 + 5000 }),
      mark("amazon", "amzn1.adg.product.db-1", "Db Fixture One", { playMinutes: 5, at: T0 - 5000 }),
    ]);

    const one = (await pull()).find((change) => change.entry.title === "Db Fixture One");
    expect(one?.entry).toMatchObject({
      kind: "game",
      shelf: "own",
      rating: 8,
      progress: { playMinutes: 120_000 },
    });
    expect(one?.entry.ratingAt).toBe(new Date(T0 + 5000).toISOString());
    expect(one?.links).toMatchObject([
      { platform: "amazon", platformId: "amzn1.adg.product.db-1" },
    ]);
  });

  it("keeps one entry when two devices push the same new game at once", async () => {
    const push = () => pushGameMarks(userId, [mark("steam", "db-race", "Db Fixture Race")]);
    await Promise.all([push(), push(), push()]);
    expect(await pull()).toHaveLength(1);
  });

  it("merges two entries once the store ids resolve to one catalog game", async () => {
    const [game] = await db()
      .select({ id: games.id, igdbId: sql<number>`(${games.sources}->>'igdbId')::int` })
      .from(games)
      .where(isNotNull(sql`${games.sources}->>'igdbId'`))
      .limit(1);
    if (game === undefined) throw new Error("The seeded catalog has no game with an IGDB id.");
    const same = { igdbId: game.igdbId, title: "Same" };

    await pushGameMarks(userId, [mark("steam", "db-m1", "Db Fixture Left", { rating: 6 })]);
    await pushGameMarks(userId, [mark("gog", "db-m2", "Db Fixture Right", { playMinutes: 90 })]);
    expect(await pull()).toHaveLength(2);

    resolveStoreGames.mockResolvedValue({
      games: new Map([
        ["steam:db-m1", same],
        ["gog:db-m2", same],
      ]),
      failed: false,
    });
    await pushGameMarks(userId, [
      mark("steam", "db-m1", "Db Fixture Left", { at: T0 + 1000 }),
      mark("gog", "db-m2", "Db Fixture Right", { at: T0 + 1000 }),
    ]);

    const left = await pull();
    expect(left).toHaveLength(1);
    expect(left[0]?.entry).toMatchObject({ rating: 6, progress: { playMinutes: 90 } });
    expect(left[0]?.links.map((link) => link.platform).sort()).toEqual(["gog", "steam"]);
  });

  it("trashes a removed custom game and brings it back when it is added again", async () => {
    await pushGameMarks(userId, [mark("custom", "db-c1", "Db Fixture Custom")]);
    await pushGameMarks(userId, [
      mark("custom", "db-c1", "Db Fixture Custom", { removed: true, at: T0 + 1000 }),
    ]);
    expect(await pull()).toMatchObject([{ entry: { shelf: "trash" }, links: [] }]);

    await pushGameMarks(userId, [mark("custom", "db-c2", "Db Fixture Custom", { at: T0 + 2000 })]);
    expect(await pull()).toMatchObject([
      { entry: { shelf: "own" }, links: [{ platformId: "db-c2" }] },
    ]);
  });
});
