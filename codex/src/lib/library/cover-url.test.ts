import { describe, expect, it } from "vitest";
import type { Game } from "@/types/library";
import { coverUrl } from "./cover-url";

function makeGame(overrides: Partial<Game> = {}): Game {
  return {
    id: 1,
    platform: "steam",
    platformId: "1001",
    title: "Alpha Drift",
    installDir: "C:/Games/Alpha",
    sizeBytes: 1024,
    rating: null,
    hidden: false,
    ...overrides,
  };
}

describe("coverUrl", () => {
  it("returns the Steam CDN cover URL for numeric Steam app ids", () => {
    const game = makeGame({ platform: "steam", platformId: "42070" });

    expect(coverUrl(game)).toBe(
      "https://steamcdn-a.akamaihd.net/steam/apps/42070/library_600x900.jpg",
    );
  });

  it("returns null for non-numeric or empty Steam platformIds", () => {
    expect(coverUrl(makeGame({ platform: "steam", platformId: "app-42" }))).toBeNull();
    expect(coverUrl(makeGame({ platform: "steam", platformId: "" }))).toBeNull();
  });

  it("returns null for Epic and GOG games even with numeric ids", () => {
    expect(coverUrl(makeGame({ platform: "epic", platformId: "12345" }))).toBeNull();
    expect(coverUrl(makeGame({ platform: "gog", platformId: "12345" }))).toBeNull();
  });
});
