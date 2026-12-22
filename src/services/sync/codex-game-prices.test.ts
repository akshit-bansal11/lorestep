import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchItadPrices, lookupId } from "@/lib/providers/itad";
import { codexGamePrices, mapItadPriceEntry } from "@/services/sync/codex-game-prices";
import { resolveStoreGames } from "@/services/sync/resolve-store-games";

vi.mock("@/lib/providers/itad", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/providers/itad")>();
  return {
    ...actual,
    lookupId: vi.fn(),
    fetchItadPrices: vi.fn(),
  };
});

vi.mock("@/services/sync/resolve-store-games", () => ({
  resolveStoreGames: vi.fn(),
}));

const mockLookupId = vi.mocked(lookupId);
const mockFetchItadPrices = vi.mocked(fetchItadPrices);
const mockResolveStoreGames = vi.mocked(resolveStoreGames);

const NOW_ISO = "2026-12-19T00:00:00.000Z";

beforeEach(() => {
  mockLookupId.mockReset();
  mockFetchItadPrices.mockReset();
  mockResolveStoreGames.mockReset();
  vi.stubEnv("ITAD_API_KEY", "test-itad-key");
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("mapItadPriceEntry", () => {
  it("maps the cheapest deal and historyLow without inventing releasePrice", () => {
    const entry = {
      id: "itad-1",
      deals: [
        {
          price: { amount: 19.99, currency: "USD" },
          regular: { amount: 39.99, currency: "USD" },
          url: "https://store.example/expensive",
        },
        {
          price: { amount: 9.99, currency: "USD" },
          regular: { amount: 39.99, currency: "USD" },
          url: "https://store.example/cheapest",
        },
      ],
      historyLow: { all: { amount: 4.99, currency: "USD" } },
    };

    const result = mapItadPriceEntry("steam:620", entry, NOW_ISO);

    expect(result).toEqual({
      key: "steam:620",
      currency: "USD",
      current: 9.99,
      regular: 39.99,
      historicLow: 4.99,
      url: "https://store.example/cheapest",
      updatedAt: NOW_ISO,
    });
    expect(result).not.toHaveProperty("releasePrice");
  });

  it("omits non-https URLs and fields ITAD does not return", () => {
    const httpEntry = {
      id: "itad-2",
      deals: [
        {
          price: { amount: 14.5, currency: "EUR" },
          url: "http://insecure.example/deal",
        },
      ],
    };
    expect(mapItadPriceEntry("gog:1", httpEntry, NOW_ISO)).toEqual({
      key: "gog:1",
      currency: "EUR",
      current: 14.5,
      updatedAt: NOW_ISO,
    });

    const jsUrlEntry = {
      id: "itad-3",
      deals: [{ price: { amount: 10, currency: "GBP" }, url: "javascript:alert(1)" }],
    };
    expect(mapItadPriceEntry("gog:2", jsUrlEntry, NOW_ISO)).not.toHaveProperty("url");

    const lowOnlyEntry = {
      id: "itad-4",
      deals: [],
      historyLow: { all: { amount: 2.5, currency: "USD" } },
    };
    expect(mapItadPriceEntry("steam:400", lowOnlyEntry, NOW_ISO)).toEqual({
      key: "steam:400",
      currency: "USD",
      historicLow: 2.5,
      updatedAt: NOW_ISO,
    });
  });

  it("returns null when currency or all price figures are missing", () => {
    expect(
      mapItadPriceEntry("steam:1", { deals: [{ price: { amount: 9.99 } }] }, NOW_ISO),
    ).toBeNull();
    expect(
      mapItadPriceEntry("steam:2", { deals: [], historyLow: { all: { amount: 5 } } }, NOW_ISO),
    ).toBeNull();
    expect(mapItadPriceEntry("steam:3", { deals: [] }, NOW_ISO)).toBeNull();
    expect(mapItadPriceEntry("steam:4", null, NOW_ISO)).toBeNull();
  });
});

describe("codexGamePrices", () => {
  it("fetches prices per normalized country and caches per game+country", async () => {
    mockResolveStoreGames.mockResolvedValue({
      games: new Map([
        ["steam:620", { igdbId: 72, title: "Portal 2" }],
        ["gog:1207658924", { igdbId: 1942, title: "The Witcher 3" }],
      ]),
      failed: false,
    });
    mockLookupId.mockImplementation((title) =>
      Promise.resolve(title === "Portal 2" ? "itad-portal-2" : "itad-witcher-3"),
    );
    mockFetchItadPrices.mockResolvedValue([
      {
        id: "itad-portal-2",
        deals: [
          {
            price: { amount: 9.99, currency: "EUR" },
            regular: { amount: 19.99, currency: "EUR" },
            url: "https://itad.link/portal-2",
          },
        ],
        historyLow: { all: { amount: 1.99, currency: "EUR" } },
      },
    ]);

    const items = await codexGamePrices(
      [
        { platform: "steam", platformId: "620" },
        { platform: "gog", platformId: "1207658924" },
      ],
      "de",
      "user-a",
    );

    expect(mockFetchItadPrices).toHaveBeenCalledWith(
      ["itad-portal-2", "itad-witcher-3"],
      "test-itad-key",
      "DE",
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      key: "steam:620",
      currency: "EUR",
      current: 9.99,
      regular: 19.99,
      historicLow: 1.99,
      url: "https://itad.link/portal-2",
    });

    // Cached hit for DE skips all provider calls.
    mockResolveStoreGames.mockReset();
    mockLookupId.mockReset();
    mockFetchItadPrices.mockReset();

    const cached = await codexGamePrices(
      [{ platform: "steam", platformId: "620" }],
      "DE",
      "user-a",
    );
    expect(cached).toHaveLength(1);
    expect(cached[0]?.currency).toBe("EUR");
    expect(mockResolveStoreGames).not.toHaveBeenCalled();
    expect(mockLookupId).not.toHaveBeenCalled();
    expect(mockFetchItadPrices).not.toHaveBeenCalled();

    // Different country misses the DE cache and falls back invalid country codes to US.
    mockResolveStoreGames.mockResolvedValue({
      games: new Map([["steam:620", { igdbId: 72, title: "Portal 2" }]]),
      failed: false,
    });
    mockLookupId.mockResolvedValue("itad-portal-2");
    mockFetchItadPrices.mockResolvedValue([
      {
        id: "itad-portal-2",
        deals: [{ price: { amount: 10, currency: "USD" } }],
      },
    ]);

    const usItems = await codexGamePrices(
      [{ platform: "steam", platformId: "620" }],
      "invalid",
      "user-a",
    );
    expect(mockFetchItadPrices).toHaveBeenCalledWith(["itad-portal-2"], "test-itad-key", "US");
    expect(usItems[0]?.currency).toBe("USD");
  });

  it("answers 503 not_configured when ITAD_API_KEY is missing, and calls nothing", async () => {
    vi.stubEnv("ITAD_API_KEY", "");

    await expect(
      codexGamePrices([{ platform: "steam", platformId: "400" }], "US", "user-a"),
    ).rejects.toMatchObject({ status: 503, code: "not_configured" });
    expect(mockResolveStoreGames).not.toHaveBeenCalled();
  });

  it("answers 503 when IGDB fails, rather than omitting the games", async () => {
    mockResolveStoreGames.mockResolvedValue({ games: new Map(), failed: true });

    await expect(
      codexGamePrices([{ platform: "steam", platformId: "400" }], "US", "user-a"),
    ).rejects.toMatchObject({ status: 503, code: "provider_unavailable" });
  });

  it("lets an ITAD failure through as its own error, never an empty 200", async () => {
    mockResolveStoreGames.mockResolvedValue({
      games: new Map([["steam:400", { igdbId: 71, title: "Portal" }]]),
      failed: false,
    });
    mockLookupId.mockRejectedValue(new Error("boom"));

    await expect(
      codexGamePrices([{ platform: "steam", platformId: "400" }], "US", "user-a"),
    ).rejects.toThrow("boom");
  });

  it("omits a game ITAD does not know without failing", async () => {
    mockResolveStoreGames.mockResolvedValue({
      games: new Map([["steam:401", { igdbId: 72, title: "Nothing" }]]),
      failed: false,
    });
    mockLookupId.mockResolvedValue(null);

    expect(
      await codexGamePrices([{ platform: "steam", platformId: "401" }], "US", "user-a"),
    ).toEqual([]);
  });
});
