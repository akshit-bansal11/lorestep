import { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpError } from "@/lib/http/http-error";
import {
  createEntry,
  deleteEntry,
  getEntry,
  listDeletedEntries,
  listEntries,
  restoreEntry,
  setGameEntry,
  updateEntry,
} from "@/services/log/entries-service";

// A stand-in for the drizzle builder: every step returns another awaitable step, `where` records
// its condition, and awaiting a `select` yields `state.selectRows`, anything else `state.rows`.
// `execute` answers `state.execute`.
const state = vi.hoisted(() => {
  const rows: unknown[] = [];
  const selectRows: unknown[] = [];
  const where: unknown[] = [];
  return {
    rows,
    selectRows,
    where,
    execute: (): Promise<unknown> => Promise.resolve({ rows: [] }),
  };
});

vi.mock("@/lib/db/client", () => {
  function chain(rows: unknown): unknown {
    const next = () => chain(rows);
    return Object.assign(Promise.resolve(rows), {
      from: next,
      set: next,
      orderBy: next,
      limit: next,
      returning: next,
      where: (condition: unknown) => {
        state.where.push(condition);
        return next();
      },
    });
  }
  return {
    db: () => ({
      select: () => chain(state.selectRows),
      update: () => chain(state.rows),
      execute: () => state.execute(),
    }),
  };
});

const USER_B = "user-b";
const ID = "0b6f3c1e-8a5d-4c2b-9e7f-1a2b3c4d5e6f";

function lastWhere() {
  const condition = state.where.at(-1);
  if (!(condition instanceof SQL)) throw new Error("no WHERE recorded");
  return new PgDialect().sqlToQuery(condition);
}

describe("entries service", () => {
  beforeEach(() => {
    state.rows = [];
    state.selectRows = [];
    state.where = [];
    state.execute = () => Promise.resolve({ rows: [] });
  });

  it.each([
    ["get", () => getEntry(USER_B, ID)],
    ["update", () => updateEntry(USER_B, ID, { notes: "x" })],
    ["delete", () => deleteEntry(USER_B, ID)],
  ] as const)("%s scopes the id to the caller and finds no foreign row", async (_, run) => {
    const result = await run();

    expect(result === null || result === false).toBe(true);
    const { sql, params } = lastWhere();
    expect(sql).toContain('"entries"."id" = $');
    expect(sql).toContain('"entries"."user_id" = $');
    expect(sql).toContain('"entries"."deleted_at" is null');
    expect(params).toEqual(expect.arrayContaining([ID, USER_B]));
  });

  it("lists only the caller's live entries", async () => {
    await listEntries(USER_B, { limit: 50 });

    const { sql, params } = lastWhere();
    expect(sql).toContain('"entries"."user_id" = $');
    expect(sql).toContain('"entries"."deleted_at" is null');
    expect(params).toContain(USER_B);
  });

  it("hides archived entries by default", async () => {
    await listEntries(USER_B, { limit: 50 });

    expect(lastWhere().sql).toContain('"entries"."archived_at" is null');
  });

  it("lists only archived entries for the archived filter, whatever their status", async () => {
    await listEntries(USER_B, { limit: 50, status: "archived" });

    const { sql } = lastWhere();
    expect(sql).toContain('"entries"."archived_at" is not null');
    expect(sql).not.toContain('"entries"."status" =');
  });

  it("filters live entries by status", async () => {
    await listEntries(USER_B, { limit: 50, status: "completed" });

    const { sql, params } = lastWhere();
    expect(sql).toContain('"entries"."archived_at" is null');
    expect(sql).toContain('"entries"."status" = $');
    expect(params).toContain("completed");
  });

  it("refuses a cursor it did not mint", async () => {
    await expect(listEntries(USER_B, { limit: 50, cursor: "bm9wZQ" })).rejects.toMatchObject({
      status: 400,
    });
  });

  it("answers 409 duplicate on a unique violation", async () => {
    state.execute = () => Promise.reject(Object.assign(new Error("dup"), { code: "23505" }));

    const created = createEntry(USER_B, { kind: "movie", title: "Dune" });

    await expect(created).rejects.toBeInstanceOf(HttpError);
    await expect(created).rejects.toMatchObject({ status: 409, code: "duplicate" });
  });

  it("answers 409 archived when the colliding entry is in the archive", async () => {
    state.execute = () => Promise.reject(Object.assign(new Error("dup"), { code: "23505" }));
    state.selectRows = [{ id: ID }];

    await expect(
      createEntry(USER_B, { kind: "game", title: "Hades", gameId: "hades" }),
    ).rejects.toMatchObject({ status: 409, code: "archived" });
  });

  it("keeps 409 duplicate when no archived entry holds the id", async () => {
    state.execute = () => Promise.reject(Object.assign(new Error("dup"), { code: "23505" }));

    await expect(
      createEntry(USER_B, { kind: "game", title: "Hades", gameId: "hades" }),
    ).rejects.toMatchObject({ status: 409, code: "duplicate" });
  });

  it("answers 409 limit when the capped insert returns no row", async () => {
    await expect(createEntry(USER_B, { kind: "movie", title: "Dune" })).rejects.toMatchObject({
      status: 409,
      code: "limit",
    });
  });

  it("caps a new game entry like create: 409 limit at the cap", async () => {
    state.selectRows = [{ title: "Hades" }];

    await expect(setGameEntry(USER_B, "hades", { status: "playing" })).rejects.toMatchObject({
      status: 409,
      code: "limit",
    });
    const { sql, params } = lastWhere();
    expect(sql).toContain('"entries"."game_id" = $');
    expect(params).toEqual(expect.arrayContaining([USER_B, "hades"]));
  });

  it("restore scopes to the caller's tombstone inside the purge window and answers null otherwise", async () => {
    await expect(restoreEntry(USER_B, ID)).resolves.toBeNull();

    const { sql, params } = lastWhere();
    expect(sql).toContain('"entries"."user_id" = $');
    expect(sql).toContain('"entries"."deleted_at" > $');
    expect(params).toEqual(expect.arrayContaining([ID, USER_B]));
  });

  it("lists only the caller's tombstones inside the purge window", async () => {
    await listDeletedEntries(USER_B);

    const { sql, params } = lastWhere();
    expect(sql).toContain('"entries"."user_id" = $');
    expect(sql).toContain('"entries"."deleted_at" > $');
    expect(params).toEqual(expect.arrayContaining([USER_B]));
  });

  it("restore answers 409 limit when the tombstone exists but the library is full", async () => {
    state.selectRows = [{ id: ID }];

    await expect(restoreEntry(USER_B, ID)).rejects.toMatchObject({ status: 409, code: "limit" });
  });
});
