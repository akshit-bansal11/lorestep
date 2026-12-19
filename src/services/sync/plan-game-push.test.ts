import { describe, expect, it } from "vitest";

import { ENTRY_LIMITS } from "@/constants/log/entries";
import { SYNC_LIMITS } from "@/constants/sync/sync";
import { planGamePush } from "@/services/sync/plan-game-push";
import type { GameCandidate, GameLink, GameMark } from "@/types/sync/game-sync";
import { normTitle } from "@/utils/log/norm-title";

const NOW = 1_800_000_000_000;
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const TITLE = "Portal 2";

const mark = (over: Partial<GameMark> = {}): GameMark => ({
  kind: "game",
  platform: "steam",
  platformId: "620",
  title: TITLE,
  at: NOW - 1000,
  ...over,
});

const candidate = (over: Partial<GameCandidate> = {}): GameCandidate => ({
  id: A,
  titleNorm: "something else",
  gameId: null,
  createdAt: 1000,
  status: null,
  statusAt: null,
  rating: null,
  ratingAt: null,
  playMinutes: null,
  playMinutesAt: null,
  notes: "",
  shelf: "own",
  extSource: null,
  extId: null,
  imageUrl: null,
  startedAt: null,
  completedAt: null,
  repeatCount: 0,
  device: null,
  storefront: "steam",
  ...over,
});

const link = (over: Partial<GameLink> = {}): GameLink => ({
  platform: "steam",
  platformId: "620",
  entryId: A,
  updatedAt: 0,
  ...over,
});

const plan = (
  marks: GameMark[],
  links: GameLink[] = [],
  candidates: GameCandidate[] = [],
  gameIds: [string, string][] = [],
) => {
  let n = 0;
  const nextId = () => {
    n += 1;
    return `new-${n}`;
  };
  return planGamePush(marks, links, candidates, new Map(gameIds), NOW, nextId);
};

const types = (result: ReturnType<typeof plan>) => result.ops.map((op) => op.type);

describe("planGamePush dedup", () => {
  it("creates and links an entry from a mark with no optional field", () => {
    const result = plan([mark()]);

    expect(types(result)).toEqual(["createGame", "link"]);
    expect(result.ops[0]).toMatchObject({
      id: "new-1",
      status: null,
      rating: null,
      gameId: null,
      storefront: "steam",
    });
    expect(result.ops[1]).toMatchObject({ entryId: "new-1", fresh: true });
    expect(result).toMatchObject({ creates: 1, applied: 1, skipped: 0 });
    expect(result.results[0]).toMatchObject({ platform: "steam", platformId: "620" });
  });

  it("(a) follows the link first, even when another entry matches the title", () => {
    const twin = candidate({ id: B, titleNorm: normTitle(TITLE) });
    const result = plan([mark({ status: "completed" })], [link()], [candidate({ id: A }), twin]);

    expect(types(result)).toEqual(["status"]);
    expect(result.results[0]?.entryId).toBe(A);
  });

  it("(b) lands on the live entry that holds the resolved game id", () => {
    const result = plan([mark()], [], [candidate({ id: B, gameId: "g1" })], [["steam:620", "g1"]]);

    expect(types(result)).toEqual(["link", "touch"]);
    expect(result.results[0]?.entryId).toBe(B);
  });

  it("(c) takes exactly one title match, and creates when two entries share the title", () => {
    const same = { titleNorm: normTitle(TITLE) };
    expect(plan([mark()], [], [candidate(same)]).results[0]?.entryId).toBe(A);

    const two = plan([mark()], [], [candidate(same), candidate({ ...same, id: B })]);
    expect(two.creates).toBe(1);
  });

  it("(c) never takes an entry that holds another game's id", () => {
    const result = plan(
      [mark()],
      [],
      [candidate({ titleNorm: normTitle(TITLE), gameId: "g2" })],
      [["steam:620", "g1"]],
    );

    expect(result.ops[0]).toMatchObject({ type: "createGame", gameId: "g1" });
  });

  it("sets the game id on a matched entry without one", () => {
    const result = plan([mark()], [link()], [candidate()], [["steam:620", "g1"]]);

    expect(result.ops[0]).toEqual({ type: "gameId", id: A, gameId: "g1" });
  });

  it("merges into the older entry when another already holds the game id", () => {
    const newer = candidate({ id: A, createdAt: 2000, status: "planned", statusAt: 100 });
    const holder = candidate({ id: B, createdAt: 1000, gameId: "g1" });
    const result = plan([mark()], [link()], [newer, holder], [["steam:620", "g1"]]);

    expect(result.ops[0]).toEqual({ type: "drop", id: A });
    expect(result.ops[1]).toEqual({ type: "relink", from: A, to: B });
    expect(result.ops[2]).toMatchObject({ type: "status", id: B, status: "planned" });
    expect(types(result)).not.toContain("link");
    expect(result.results[0]?.entryId).toBe(B);
  });

  it("drops the holder first when the linked entry is the older one, then takes its game id", () => {
    const older = candidate({ id: A, createdAt: 1000 });
    const holder = candidate({ id: B, createdAt: 2000, gameId: "g1" });
    const result = plan([mark()], [link()], [older, holder], [["steam:620", "g1"]]);

    expect(types(result).slice(0, 3)).toEqual(["drop", "relink", "gameId"]);
    expect(result.ops[0]).toEqual({ type: "drop", id: B });
    expect(result.ops[2]).toEqual({ type: "gameId", id: A, gameId: "g1" });
  });
});

describe("planGamePush clocks", () => {
  it("applies each field on its own clock", () => {
    const entry = candidate({
      status: "completed",
      statusAt: NOW - 5000,
      rating: 8,
      ratingAt: NOW - 10,
    });
    const result = plan([mark({ status: "dropped", rating: 3 })], [link()], [entry]);

    expect(types(result)).toEqual(["status"]);
    expect(result).toMatchObject({ applied: 1, skipped: 0 });
  });

  it("treats a null clock as older than any push", () => {
    const entry = candidate({ rating: 8, playMinutes: 30 });
    const result = plan([mark({ rating: 4, playMinutes: 60 })], [link()], [entry]);

    expect(types(result)).toEqual(["rating", "playMinutes"]);
  });

  it("skips a stale or equal mark but still reports it in results", () => {
    const entry = candidate({
      status: "completed",
      statusAt: NOW - 1000,
      rating: 8,
      ratingAt: NOW - 1000,
      playMinutes: 5,
      playMinutesAt: NOW - 1000,
    });
    const result = plan([mark({ status: null, rating: 1, playMinutes: 0 })], [link()], [entry]);

    expect(result.ops).toEqual([]);
    expect(result).toMatchObject({ applied: 0, skipped: 1 });
    expect(result.results[0]).toMatchObject({ platformId: "620", entryId: A, status: "completed" });
  });

  it("clamps a clock from the future", () => {
    const result = plan([mark({ at: NOW * 2, status: "completed" })], [link()], [candidate()]);

    expect(result.ops[0]).toMatchObject({
      type: "status",
      statusAt: NOW + SYNC_LIMITS.futureSkewMs,
    });
  });

  it("clears a status with null and never deletes the entry", () => {
    const entry = candidate({ status: "completed", statusAt: 1 });
    const result = plan([mark({ status: null })], [link()], [entry]);

    expect(result.ops[0]).toMatchObject({ type: "status", status: null, remove: false });
  });

  it("applies two marks for one game in one push, in order", () => {
    const result = plan([
      mark({ at: NOW - 2000, status: "in_progress" }),
      mark({ at: NOW - 1000, status: "completed", rating: 9 }),
    ]);

    expect(types(result)).toEqual(["createGame", "link", "status", "rating"]);
    expect(result.creates).toBe(1);
    expect(result.results.map((entry) => entry.entryId)).toEqual(["new-1", "new-1"]);
  });

  it("sets the PC device from installed once and never clears it", () => {
    expect(types(plan([mark({ installed: true })], [link()], [candidate()]))).toEqual([
      "installed",
    ]);
    const held = candidate({ device: "ps5" });
    expect(plan([mark({ installed: true })], [link()], [held]).ops).toEqual([]);
    expect(plan([mark({ installed: false })], [link()], [candidate()]).ops).toEqual([]);
  });
});

describe("planGamePush removed", () => {
  const removed = mark({ removed: true });

  it("drops only that link and keeps the entry while another link remains", () => {
    const links = [link(), link({ platform: "gog", platformId: "1" })];
    const result = plan([removed], links, [candidate()]);

    expect(types(result)).toEqual(["unlink", "touch", "trash"]);
    expect(result.applied).toBe(1);
  });

  it("moves an entry with no link left to the trash shelf, never deleting it", () => {
    const result = plan([removed], [link()], [candidate()]);

    expect(types(result)).toEqual(["unlink", "touch", "trash"]);
    expect(types(result)).not.toContain("drop");
  });

  it("ignores a stale removal and a removal of an unknown link", () => {
    const stale = plan([removed], [link({ updatedAt: NOW })], [candidate()]);
    expect(stale.ops).toEqual([]);
    expect(stale).toMatchObject({ applied: 0, skipped: 1 });

    const unknown = plan([removed], [], []);
    expect(unknown.ops).toEqual([]);
    expect(unknown.results[0]).toMatchObject({ platformId: "620", entryId: null });
  });
});

describe("planGamePush links and the trash shelf", () => {
  it("stamps a new game link with the clamped mark clock, so add then remove works", () => {
    const first = plan([mark({ at: NOW - 2000 }), mark({ at: NOW - 1000, removed: true })]);

    expect(first.ops.find((op) => op.type === "link")).toMatchObject({ at: NOW - 2000 });
    expect(types(first)).toEqual(["createGame", "link", "unlink", "touch", "trash"]);
    expect(first.applied).toBe(2);
  });

  it("does not take a same-title entry that is linked to another id on the same store", () => {
    const edition = candidate({ titleNorm: normTitle(TITLE) });
    const other = link({ platformId: "999" });
    const result = plan([mark()], [other], [edition]);

    expect(result.creates).toBe(1);
    // Another store's link does not make it a different edition.
    const gog = plan([mark()], [link({ platform: "gog", platformId: "999" })], [edition]);
    expect(gog.creates).toBe(0);
  });

  it("sees a same-push link made earlier when matching titles", () => {
    const result = plan([
      mark({ platformId: "1", title: "Dead Space (2008)" }),
      mark({ platformId: "2", title: "Dead Space" }),
    ]);

    // normTitle drops the parentheses; the second is still a different Steam id.
    expect(result.creates).toBe(2);
  });

  it("owns a trashed entry again when its first link comes back", () => {
    const trashed = candidate({ titleNorm: normTitle(TITLE), shelf: "trash" });
    const result = plan([mark({ platform: "custom", platformId: "mine" })], [], [trashed]);

    expect(types(result)).toEqual(["untrash", "link"]);
    expect(result.applied).toBe(1);
  });

  it("keeps a trashed entry's shelf while it still has another link", () => {
    const trashed = candidate({ titleNorm: normTitle(TITLE), shelf: "trash" });
    const result = plan([mark()], [link({ platform: "gog", platformId: "1" })], [trashed]);

    expect(result.ops.map((op) => op.type)).not.toContain("untrash");
  });
});

describe("planGamePush merge keeps the dropped entry's data", () => {
  const holder = (over: Partial<GameCandidate>) =>
    candidate({ id: B, createdAt: 1000, gameId: "g1", ...over });
  const newer = (over: Partial<GameCandidate>) => candidate({ id: A, createdAt: 2000, ...over });
  const merged = (kept: GameCandidate, dropped: GameCandidate) =>
    plan([mark()], [link()], [dropped, kept], [["steam:620", "g1"]]);
  const fields = (result: ReturnType<typeof plan>) =>
    result.ops.find((op) => op.type === "mergeFields");

  it("fills empty fields from the other entry and joins both notes with a blank line", () => {
    const result = merged(
      holder({ notes: "kept note" }),
      newer({
        notes: "other note",
        imageUrl: "https://img.test/a.jpg",
        extSource: "igdb",
        extId: "72",
        device: "pc",
        storefront: "steam",
        shelf: "wishlist",
      }),
    );

    expect(fields(result)).toMatchObject({
      id: B,
      notes: "kept note\n\nother note",
      imageUrl: "https://img.test/a.jpg",
      extSource: "igdb",
      extId: "72",
      device: "pc",
    });
    expect(result.ops.map((op) => op.type)).not.toContain("repointList");
  });

  it("cuts joined notes at the cap and never repeats identical ones", () => {
    const long = "x".repeat(ENTRY_LIMITS.notes - 3);
    const cut = fields(merged(holder({ notes: long }), newer({ notes: "second note" })));
    expect(cut).toMatchObject({ notes: `${long}\n\ns`.slice(0, ENTRY_LIMITS.notes) });

    const same = fields(merged(holder({ notes: "same" }), newer({ notes: "same" })));
    expect(same).toMatchObject({ notes: "same" });
  });

  it("takes the earliest start, the latest completion and the larger repeat count", () => {
    const result = merged(
      holder({ startedAt: 500, completedAt: 800, repeatCount: 1 }),
      newer({ startedAt: 300, completedAt: 900, repeatCount: 3 }),
    );

    expect(fields(result)).toMatchObject({ startedAt: 300, completedAt: 900, repeatCount: 3 });
  });

  it("re-points the dropped entry's list items when both have different external ids", () => {
    const result = merged(
      holder({ extSource: "igdb", extId: "72" }),
      newer({ extSource: "tmdb", extId: "9" }),
    );

    expect(result.ops).toContainEqual({
      type: "repointList",
      fromSource: "tmdb",
      fromId: "9",
      toSource: "igdb",
      toId: "72",
    });
    expect(fields(result)).toMatchObject({ extSource: "igdb", extId: "72" });
  });
});
