import { describe, expect, it } from "vitest";

import { SYNC_LIMITS } from "@/constants/sync/sync";
import { syncPullQuerySchema } from "@/schemas/sync/pull";
import { syncPushSchema } from "@/schemas/sync/push";

const MARK = {
  platform: "netflix",
  platformId: "81234",
  title: "The Boys",
  kind: "series",
  url: "https://www.netflix.com/title/81234",
  status: "in_progress",
  at: 1_800_000_000_000,
};

describe("syncPushSchema", () => {
  it("accepts an extension mark and reads an empty kind or url as absent", () => {
    const parsed = syncPushSchema.parse({ marks: [{ ...MARK, kind: "", url: "" }] });
    expect(parsed.marks[0]).toMatchObject({ kind: undefined, url: undefined });
  });

  it("rejects an unknown platform, a bad platform id and a non-https url", () => {
    for (const bad of [
      { platform: "disneyplus" },
      { platformId: "../x" },
      { url: "http://www.netflix.com/title/1" },
    ]) {
      expect(syncPushSchema.safeParse({ marks: [{ ...MARK, ...bad }] }).success).toBe(false);
    }
  });

  it("cleans the title and rejects one with nothing left", () => {
    const parsed = syncPushSchema.parse({ marks: [{ ...MARK, title: " The​Boys\n" }] });
    expect(parsed.marks[0]?.title).toBe("TheBoys");
    expect(syncPushSchema.safeParse({ marks: [{ ...MARK, title: "​" }] }).success).toBe(false);
  });

  it("takes a null status as a clear and caps a push at 200 marks", () => {
    expect(syncPushSchema.safeParse({ marks: [{ ...MARK, status: null }] }).success).toBe(true);
    const marks = Array.from({ length: SYNC_LIMITS.pushMax + 1 }, () => MARK);
    expect(syncPushSchema.safeParse({ marks }).success).toBe(false);
  });
});

const GAME = {
  kind: "game",
  platform: "epic",
  platformId: "ns:item:app",
  title: "Hades",
  at: 1_800_000_000_000,
};

describe("syncPushSchema game marks", () => {
  it("accepts a bare mark, a clear and every optional field, and keeps absent as absent", () => {
    const bare = syncPushSchema.parse({ marks: [GAME] });
    expect(bare.marks[0]).toEqual(GAME);
    const full = {
      ...GAME,
      status: null,
      rating: null,
      playMinutes: 90,
      installed: true,
      removed: false,
    };
    expect(syncPushSchema.safeParse({ marks: [full] }).success).toBe(true);
  });

  it("takes the game id characters of every store and rejects the rest", () => {
    for (const platformId of ["620", "ns:item:app", "Studio.Game_x!App", "a.b-c"]) {
      expect(syncPushSchema.safeParse({ marks: [{ ...GAME, platformId }] }).success).toBe(true);
    }
    for (const platformId of ["a b", "../x", "", "x".repeat(SYNC_LIMITS.platformId + 1)]) {
      expect(syncPushSchema.safeParse({ marks: [{ ...GAME, platformId }] }).success).toBe(false);
    }
  });

  it("refuses a game kind on a streaming platform, a game platform on a streaming kind", () => {
    expect(syncPushSchema.safeParse({ marks: [{ ...GAME, platform: "netflix" }] }).success).toBe(
      false,
    );
    expect(syncPushSchema.safeParse({ marks: [{ ...MARK, platform: "steam" }] }).success).toBe(
      false,
    );
    expect(syncPushSchema.safeParse({ marks: [{ ...MARK, kind: "game" }] }).success).toBe(false);
    expect(syncPushSchema.safeParse({ marks: [{ ...GAME, kind: "series" }] }).success).toBe(false);
  });

  it("bounds rating to 1..10 and play time to a non-negative integer", () => {
    for (const bad of [{ rating: 0 }, { rating: 11 }, { rating: 5.5 }, { playMinutes: -1 }]) {
      expect(syncPushSchema.safeParse({ marks: [{ ...GAME, ...bad }] }).success).toBe(false);
    }
    expect(
      syncPushSchema.safeParse({ marks: [{ ...GAME, rating: 10, playMinutes: 0 }] }).success,
    ).toBe(true);
  });
});

describe("play time cap", () => {
  it("takes a Steam-sized play time and still rejects an absurd one", () => {
    const game = {
      kind: "game",
      platform: "steam",
      platformId: "620",
      title: "Portal 2",
      at: 1_800_000_000_000,
    };
    expect(syncPushSchema.safeParse({ marks: [{ ...game, playMinutes: 2_000_000 }] }).success).toBe(
      true,
    );
    expect(
      syncPushSchema.safeParse({ marks: [{ ...game, playMinutes: 10_000_001 }] }).success,
    ).toBe(false);
  });
});

describe("syncPullQuerySchema", () => {
  it("splits kinds, clamps the limit and rejects an unknown kind", () => {
    expect(syncPullQuerySchema.parse({ kinds: "movie,series", limit: "9999" })).toEqual({
      kinds: ["movie", "series"],
      limit: SYNC_LIMITS.pullMax,
    });
    expect(syncPullQuerySchema.safeParse({ kinds: "movie,podcast" }).success).toBe(false);
  });
});
