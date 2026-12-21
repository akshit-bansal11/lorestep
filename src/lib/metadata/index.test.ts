import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMetadata } from "@/lib/metadata";
import { LookupError } from "@/lib/metadata/lookup-error";
import { fetchMalMetadata } from "@/lib/metadata/mal";
import { matchMal } from "@/lib/metadata/mal-match";

vi.mock("@/lib/metadata/mal", () => ({ fetchMalMetadata: vi.fn() }));
vi.mock("@/lib/metadata/mal-match", () => ({ matchMal: vi.fn() }));
vi.mock("@/lib/metadata/igdb", () => ({ fetchIgdbMetadata: vi.fn() }));
vi.mock("@/lib/metadata/omdb", () => ({ fetchOmdbMetadata: vi.fn() }));
vi.mock("@/lib/metadata/tmdb", () => ({ fetchTmdbMetadata: vi.fn() }));

const hit = { id: "38", year: 2025, image: null, anime: true, animation: true };

describe("getMetadata for anime and manga", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("looks the id up by title when the entry has none", async () => {
    vi.mocked(matchMal).mockResolvedValue(hit);
    vi.mocked(fetchMalMetadata).mockResolvedValue({ title: "Sakamoto Days" });

    const result = await getMetadata({ type: "anime", title: "Sakamoto Days One", year: "2025" });

    expect(matchMal).toHaveBeenCalledWith("Sakamoto Days One", "sakamoto days one", 2025, "anime");
    expect(fetchMalMetadata).toHaveBeenCalledWith("38", "anime");
    expect(result.data).toEqual({ title: "Sakamoto Days" });
  });

  it("uses the given id and skips the search", async () => {
    vi.mocked(fetchMalMetadata).mockResolvedValue({ title: "Two" });

    await getMetadata({ type: "anime", id: "7", title: "Title Two" });

    expect(matchMal).not.toHaveBeenCalled();
    expect(fetchMalMetadata).toHaveBeenCalledWith("7", "anime");
  });

  it("answers empty when nothing matches", async () => {
    vi.mocked(matchMal).mockResolvedValue(null);

    const result = await getMetadata({ type: "anime", title: "Title Three" });

    expect(result.data).toBeNull();
    expect(fetchMalMetadata).not.toHaveBeenCalled();
  });

  it("answers empty, not an error, when the MAL search fails", async () => {
    vi.mocked(matchMal).mockRejectedValue(new LookupError(503));

    const result = await getMetadata({ type: "anime", title: "Title Four" });

    expect(result.data).toBeNull();
  });

  it("looks a manga up on the manga endpoint", async () => {
    vi.mocked(matchMal).mockResolvedValue({ ...hit, id: "99" });
    vi.mocked(fetchMalMetadata).mockResolvedValue({ title: "Five" });

    const result = await getMetadata({ type: "manga", title: "Title Five" });

    expect(matchMal).toHaveBeenCalledWith("Title Five", "title five", null, "manga");
    expect(fetchMalMetadata).toHaveBeenCalledWith("99", "manga");
    expect(result.data).toEqual({ title: "Five" });
  });
});
