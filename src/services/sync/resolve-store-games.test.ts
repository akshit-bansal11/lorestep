import { beforeEach, describe, expect, it, vi } from "vitest";

import { safeFetchJson } from "@/lib/http/safe-fetch";
import { getIgdbAccess } from "@/lib/providers/igdb-auth";
import {
  buildExternalGamesQuery,
  mapExternalGames,
  resolveStoreGames,
} from "@/services/sync/resolve-store-games";
import type { StoreKey } from "@/types/sync/store-game";

vi.mock("@/lib/http/safe-fetch", () => ({
  safeFetchJson: vi.fn(),
}));

vi.mock("@/lib/providers/igdb-auth", () => ({
  getIgdbAccess: vi.fn(),
  igdbHeaders: ({ clientId, token }: { clientId: string; token: string }) => ({
    "Client-ID": clientId,
    Authorization: `Bearer ${token}`,
    "Content-Type": "text/plain",
  }),
}));

const mockSafeFetchJson = vi.mocked(safeFetchJson);
const mockGetIgdbAccess = vi.mocked(getIgdbAccess);

beforeEach(() => {
  mockSafeFetchJson.mockReset();
  mockGetIgdbAccess.mockReset();
  vi.restoreAllMocks();
});

describe("buildExternalGamesQuery", () => {
  it("batches supported platforms by external_game_source and skips custom and unknown sources", () => {
    const keys: StoreKey[] = [
      { platform: "steam", platformId: "620" },
      { platform: "steam", platformId: "400" },
      { platform: "steam", platformId: "620" },
      { platform: "gog", platformId: "1207658924" },
      { platform: "epic", platformId: "ns:item:app" },
      { platform: "custom", platformId: "my-game" },
      { platform: "itch", platformId: "12345" },
      { platform: "ubisoft", platformId: "abc" },
    ];

    expect(buildExternalGamesQuery(keys)).toBe(
      'where (external_game_source = 1 & uid = ("620","400")) | (external_game_source = 5 & uid = ("1207658924")) | (external_game_source = 26 & uid = ("ns:item:app")); fields external_game_source,uid,game.id,game.name; limit 500;',
    );
  });

  it("escapes quotes and backslashes out of platform ids", () => {
    const query = buildExternalGamesQuery([{ platform: "steam", platformId: '620"\\test' }]);
    expect(query).toBe(
      'where (external_game_source = 1 & uid = ("620test")); fields external_game_source,uid,game.id,game.name; limit 500;',
    );
  });

  it("returns null when no keys can be queried", () => {
    expect(buildExternalGamesQuery([])).toBeNull();
    expect(buildExternalGamesQuery([{ platform: "custom", platformId: "local-1" }])).toBeNull();
    expect(buildExternalGamesQuery([{ platform: "xbox", platformId: "abc" }])).toBeNull();
    expect(buildExternalGamesQuery([{ platform: "steam", platformId: '""\\\\' }])).toBeNull();
  });
});

describe("mapExternalGames", () => {
  it("maps matching external_games rows back to storeKey and ignores invalid rows", () => {
    const keys: StoreKey[] = [
      { platform: "steam", platformId: "620" },
      { platform: "gog", platformId: "1207658924" },
      { platform: "epic", platformId: "ns:item:app" },
      { platform: "custom", platformId: "custom-1" },
    ];

    const result = mapExternalGames(
      [
        { external_game_source: 1, uid: "620", game: { id: 72, name: "Portal 2" } },
        { external_game_source: 1, uid: "620", game: { id: 999, name: "Duplicate Hit" } },
        { external_game_source: 5, uid: "1207658924", game: { id: 1942, name: "The Witcher 3" } },
        { external_game_source: 26, uid: "ns:item:app", game: { id: 472, name: "Control" } },
        { external_game_source: 1, uid: "unknown", game: { id: 10, name: "Other" } },
        { external_game_source: 1, uid: "620", game: { id: "72", name: "Bad Id" } },
        { external_game_source: 5, uid: "bad", game: { id: 0, name: "Zero Id" } },
        { external_game_source: 5, uid: "empty", game: { id: 12, name: "   " } },
        null,
        "bad-row",
      ],
      keys,
    );

    expect([...result.entries()]).toEqual([
      ["steam:620", { igdbId: 72, title: "Portal 2" }],
      ["gog:1207658924", { igdbId: 1942, title: "The Witcher 3" }],
      ["epic:ns:item:app", { igdbId: 472, title: "Control" }],
    ]);
  });

  it("does not match custom keys even if a row mimics an id", () => {
    const result = mapExternalGames(
      [{ external_game_source: 1, uid: "620", game: { id: 72, name: "Portal 2" } }],
      [{ platform: "custom", platformId: "620" }],
    );

    expect(result.size).toBe(0);
  });
});

describe("resolveStoreGames", () => {
  it("skips IGDB completely for empty or custom-only input", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await resolveStoreGames([{ platform: "custom", platformId: "a" }]);

    expect(result.games.size).toBe(0);
    expect(result.failed).toBe(false);
    expect(mockGetIgdbAccess).not.toHaveBeenCalled();
    expect(mockSafeFetchJson).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it("returns an empty map and warns when IGDB credentials are missing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockGetIgdbAccess.mockResolvedValue(null);

    const result = await resolveStoreGames([{ platform: "steam", platformId: "620" }]);

    expect(result.games.size).toBe(0);
    expect(result.failed).toBe(true);
    expect(mockSafeFetchJson).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("returns an empty map and warns on provider failure", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockGetIgdbAccess.mockResolvedValue({ clientId: "cid", token: "tok" });
    mockSafeFetchJson.mockResolvedValue({ ok: false, error: "Provider answered 503", status: 503 });

    const result = await resolveStoreGames([{ platform: "steam", platformId: "620" }]);

    expect(result.games.size).toBe(0);
    expect(result.failed).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("queries external_games once with all supported keys and returns the resolved map", async () => {
    mockGetIgdbAccess.mockResolvedValue({ clientId: "cid", token: "tok" });
    mockSafeFetchJson.mockResolvedValue({
      ok: true,
      data: [{ external_game_source: 1, uid: "620", game: { id: 72, name: "Portal 2" } }],
    });

    const result = await resolveStoreGames([
      { platform: "steam", platformId: "620" },
      { platform: "custom", platformId: "local" },
    ]);

    expect(mockSafeFetchJson).toHaveBeenCalledTimes(1);
    expect(mockSafeFetchJson).toHaveBeenCalledWith(
      "https://api.igdb.com/v4/external_games",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Client-ID": "cid",
          Authorization: "Bearer tok",
          "Content-Type": "text/plain",
        },
        body: 'where (external_game_source = 1 & uid = ("620")); fields external_game_source,uid,game.id,game.name; limit 500;',
      }),
    );
    expect(result.games.get("steam:620")).toEqual({ igdbId: 72, title: "Portal 2" });
  });
});
