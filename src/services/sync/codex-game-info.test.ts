import { beforeEach, describe, expect, it, vi } from "vitest";

import { safeFetchJson } from "@/lib/http/safe-fetch";
import { getIgdbAccess } from "@/lib/providers/igdb-auth";
import {
  codexGameInfo,
  mapIgdbGameInfo,
  mapSteamRequirements,
  stripHtmlToText,
} from "@/services/sync/codex-game-info";
import { resolveStoreGames } from "@/services/sync/resolve-store-games";

const { rateLimit } = vi.hoisted(() => ({ rateLimit: vi.fn() }));
vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));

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

vi.mock("@/services/sync/resolve-store-games", () => ({
  resolveStoreGames: vi.fn(),
}));

const mockSafeFetchJson = vi.mocked(safeFetchJson);
const mockGetIgdbAccess = vi.mocked(getIgdbAccess);
const mockResolveStoreGames = vi.mocked(resolveStoreGames);

beforeEach(() => {
  mockSafeFetchJson.mockReset();
  mockGetIgdbAccess.mockReset();
  mockResolveStoreGames.mockReset();
  vi.restoreAllMocks();
  rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
});

describe("stripHtmlToText", () => {
  it("converts HTML tags and entities to readable plain text", () => {
    const html =
      "<strong>Minimum:</strong><br><ul><li><strong>OS:</strong> Windows&reg; 10</li><li><strong>Notes:</strong> DirectX &amp; 64-bit&#39;s</li></ul>";
    expect(stripHtmlToText(html)).toBe("Minimum:\n- OS: Windows® 10\n- Notes: DirectX & 64-bit's");
  });

  it("does not double-decode escaped entities", () => {
    expect(stripHtmlToText("&amp;lt;script&amp;gt;")).toBe("&lt;script&gt;");
  });
});

describe("mapSteamRequirements", () => {
  it("extracts minimum and recommended requirements as plain text", () => {
    const payload = {
      "620": {
        success: true,
        data: {
          pc_requirements: {
            minimum: "<strong>Minimum:</strong><br>OS: Windows 7",
            recommended: "<strong>Recommended:</strong><br>RAM: 4 GB",
          },
        },
      },
    };

    expect(mapSteamRequirements(payload, "620")).toEqual({
      minimum: "Minimum:\nOS: Windows 7",
      recommended: "Recommended:\nRAM: 4 GB",
    });
  });

  it("omits requirements when Steam returns an empty array, failure, or blank HTML", () => {
    expect(
      mapSteamRequirements({ "620": { success: true, data: { pc_requirements: [] } } }, "620"),
    ).toBeUndefined();
    expect(mapSteamRequirements({ "620": { success: false } }, "620")).toBeUndefined();
    expect(
      mapSteamRequirements(
        { "620": { success: true, data: { pc_requirements: { minimum: "<br>   " } } } },
        "620",
      ),
    ).toBeUndefined();
    expect(mapSteamRequirements(null, "620")).toBeUndefined();
  });
});

describe("mapIgdbGameInfo", () => {
  it("maps summary, genres, themes, and 0-100 ratings with source", () => {
    expect(
      mapIgdbGameInfo({
        id: 72,
        summary: "Test chambers.",
        genres: [{ name: "Puzzle" }, { name: "" }, null],
        themes: [{ name: "Sci-fi" }, { name: "Comedy" }],
        aggregated_rating: 95.44,
        rating: 91.26,
      }),
    ).toEqual({
      igdbId: 72,
      summary: "Test chambers.",
      genres: ["Puzzle"],
      themes: ["Sci-fi", "Comedy"],
      ratings: { source: "igdb", critic: 95.4, user: 91.3 },
    });
  });

  it("omits missing or out-of-range ratings and defaults absent lists", () => {
    expect(
      mapIgdbGameInfo({
        id: 1942,
        aggregated_rating: 101,
        rating: -5,
      }),
    ).toEqual({
      igdbId: 1942,
      summary: "",
      genres: [],
      themes: [],
      ratings: { source: "igdb" },
    });
  });

  it("returns null for invalid ids or non-objects", () => {
    expect(mapIgdbGameInfo({ id: 0 })).toBeNull();
    expect(mapIgdbGameInfo({ id: "72" })).toBeNull();
    expect(mapIgdbGameInfo(null)).toBeNull();
  });
});

describe("codexGameInfo", () => {
  it("fetches IGDB info and Steam requirements only for steam keys, omitting unknown keys", async () => {
    mockResolveStoreGames.mockResolvedValue({
      failed: false,
      games: new Map([
        ["steam:620", { igdbId: 72, title: "Portal 2" }],
        ["gog:1207658924", { igdbId: 1942, title: "The Witcher 3" }],
      ]),
    });
    mockGetIgdbAccess.mockResolvedValue({ clientId: "cid", token: "tok" });
    mockSafeFetchJson.mockImplementation((url) => {
      if (url.includes("api.igdb.com/v4/games")) {
        return Promise.resolve({
          ok: true,
          data: [
            {
              id: 72,
              summary: "Portal 2 summary",
              genres: [{ name: "Puzzle" }],
              themes: [{ name: "Sci-fi" }],
              aggregated_rating: 95,
              rating: 92,
            },
            {
              id: 1942,
              summary: "Witcher 3 summary",
              genres: [{ name: "RPG" }],
              themes: [{ name: "Fantasy" }],
              aggregated_rating: 93,
            },
          ],
        });
      }
      if (url.includes("store.steampowered.com/api/appdetails")) {
        return Promise.resolve({
          ok: true,
          data: {
            "620": {
              success: true,
              data: { pc_requirements: { minimum: "<strong>OS:</strong> Windows 7" } },
            },
          },
        });
      }
      return Promise.resolve({ ok: false, error: "unexpected", status: 500 });
    });

    const items = await codexGameInfo(
      [
        { platform: "steam", platformId: "620" },
        { platform: "gog", platformId: "1207658924" },
        { platform: "steam", platformId: "999999" },
      ],
      "user-a",
    );

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      key: "steam:620",
      igdbId: 72,
      summary: "Portal 2 summary",
      genres: ["Puzzle"],
      themes: ["Sci-fi"],
      ratings: { source: "igdb", critic: 95, user: 92 },
      requirements: { minimum: "OS: Windows 7" },
    });
    expect(items[1]).toMatchObject({
      key: "gog:1207658924",
      igdbId: 1942,
      summary: "Witcher 3 summary",
      genres: ["RPG"],
      themes: ["Fantasy"],
      ratings: { source: "igdb", critic: 93 },
    });
    expect(items[1]?.requirements).toBeUndefined();
    expect(mockSafeFetchJson).toHaveBeenCalledTimes(2);
  });

  it("reuses cached entries without re-calling providers", async () => {
    const items = await codexGameInfo([{ platform: "steam", platformId: "620" }], "user-a");

    expect(items).toHaveLength(1);
    expect(items[0]?.key).toBe("steam:620");
    expect(mockResolveStoreGames).not.toHaveBeenCalled();
    expect(mockSafeFetchJson).not.toHaveBeenCalled();
  });

  it("omits requirements when Steam fails but still returns IGDB info", async () => {
    mockResolveStoreGames.mockResolvedValue({
      failed: false,
      games: new Map([["steam:400", { igdbId: 71, title: "Portal" }]]),
    });
    mockGetIgdbAccess.mockResolvedValue({ clientId: "cid", token: "tok" });
    mockSafeFetchJson.mockImplementation((url) => {
      if (url.includes("api.igdb.com/v4/games")) {
        return Promise.resolve({
          ok: true,
          data: [{ id: 71, summary: "Portal summary", genres: [{ name: "Puzzle" }] }],
        });
      }
      return Promise.resolve({ ok: false, error: "Provider answered 500", status: 500 });
    });

    const items = await codexGameInfo([{ platform: "steam", platformId: "400" }], "user-a");

    expect(items).toHaveLength(1);
    expect(items[0]?.requirements).toBeUndefined();
    expect(items[0]?.summary).toBe("Portal summary");

    // Negative-cached: the next call gets the same partial item without asking again.
    await expect(
      codexGameInfo([{ platform: "steam", platformId: "400" }], "user-a"),
    ).resolves.toEqual(items);
    expect(mockResolveStoreGames).toHaveBeenCalledTimes(1);
  });

  it("answers 503 when IGDB resolution fails, even with other keys cached", async () => {
    mockResolveStoreGames.mockResolvedValue({ games: new Map(), failed: true });

    await expect(
      codexGameInfo(
        [
          { platform: "steam", platformId: "620" },
          { platform: "steam", platformId: "999" },
        ],
        "user-a",
      ),
    ).rejects.toMatchObject({ status: 503, code: "provider_unavailable" });
  });

  it("answers 503 when IGDB is not configured or its games lookup fails", async () => {
    mockResolveStoreGames.mockResolvedValue({
      games: new Map([["steam:998", { igdbId: 5, title: "X" }]]),
      failed: false,
    });
    mockGetIgdbAccess.mockResolvedValue(null);
    await expect(
      codexGameInfo([{ platform: "steam", platformId: "998" }], "user-a"),
    ).rejects.toMatchObject({
      status: 503,
      code: "not_configured",
    });

    mockGetIgdbAccess.mockResolvedValue({ clientId: "cid", token: "tok" });
    mockSafeFetchJson.mockResolvedValue({ ok: false, error: "Provider answered 429", status: 429 });
    await expect(
      codexGameInfo([{ platform: "steam", platformId: "998" }], "user-a"),
    ).rejects.toMatchObject({
      status: 503,
      code: "provider_unavailable",
    });
  });

  it("omits a game IGDB does not know without failing", async () => {
    mockResolveStoreGames.mockResolvedValue({ games: new Map(), failed: false });

    expect(await codexGameInfo([{ platform: "steam", platformId: "997" }], "user-a")).toEqual([]);
    expect(await codexGameInfo([{ platform: "steam", platformId: "997" }], "user-a")).toEqual([]);
    expect(mockResolveStoreGames).toHaveBeenCalledTimes(1);
  });
});

describe("codexGameInfo budgets", () => {
  it("answers 503 with Retry-After, not a half item, once Steam's budget is spent", async () => {
    mockResolveStoreGames.mockResolvedValue({
      failed: false,
      games: new Map([["steam:700", { igdbId: 70, title: "Seven" }]]),
    });
    mockGetIgdbAccess.mockResolvedValue({ clientId: "cid", token: "tok" });
    mockSafeFetchJson.mockResolvedValue({ ok: true, data: [{ id: 70, summary: "S" }] });
    rateLimit.mockImplementation((bucket: string) =>
      Promise.resolve({ allowed: bucket !== "outbound:steam", retryAfterSec: 9 }),
    );

    await expect(
      codexGameInfo([{ platform: "steam", platformId: "700" }], "user-a"),
    ).rejects.toMatchObject({ status: 503, headers: { "Retry-After": "9" } });
  });
});
