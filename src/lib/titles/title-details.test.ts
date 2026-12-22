import { describe, expect, it, vi } from "vitest";
import { fetchIgdbPosters } from "@/lib/titles/igdb-title";
import { getPosters, getTitleDetails } from "@/lib/titles/title-details";
import { fetchTmdbTitle } from "@/lib/titles/tmdb-title";

vi.mock("@/data/order-posters.json", () => ({
  default: { "igdb:1": "stored-game", "tmdb:movie:2": "stored-film" },
}));
vi.mock("@/lib/titles/igdb-title", () => ({
  fetchIgdbPosters: vi.fn(async () => new Map([[3, "live-game"]])),
  fetchIgdbTitle: vi.fn(),
}));
vi.mock("@/lib/titles/tmdb-title", () => ({ fetchTmdbTitle: vi.fn() }));

describe("getPosters", () => {
  it("uses a stored URL without a network call and looks up only the rest", async () => {
    const posters = await getPosters([
      { source: "igdb", id: 1 },
      { source: "tmdb", kind: "movie", id: 2 },
      { source: "igdb", id: 3 },
    ]);

    expect([...posters]).toEqual([
      ["igdb:1", "stored-game"],
      ["tmdb:movie:2", "stored-film"],
      ["igdb:3", "live-game"],
    ]);
    expect(fetchIgdbPosters).toHaveBeenCalledExactlyOnceWith([3]);
    expect(fetchTmdbTitle).not.toHaveBeenCalled();
  });
});

describe("getTitleDetails", () => {
  it("asks once for a title the provider has nothing for", async () => {
    vi.mocked(fetchTmdbTitle).mockResolvedValue(null);
    const ref = { source: "tmdb", kind: "movie", id: 404 } as const;

    await expect(getTitleDetails(ref)).resolves.toBeNull();
    await expect(getTitleDetails(ref)).resolves.toBeNull();
    expect(fetchTmdbTitle).toHaveBeenCalledTimes(1);
  });
});
