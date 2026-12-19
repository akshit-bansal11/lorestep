import { describe, expect, it } from "vitest";
import type { LibraryState } from "@/hooks/library/library-reducer";
import type { Game } from "@/types/library";
import { emptyKind } from "./empty-kind";

const GAME: Game = {
  id: 1,
  platform: "steam",
  platformId: "1001",
  title: "Alpha Drift",
  installDir: null,
  sizeBytes: null,
  rating: null,
  hidden: false,
  coverUrl: null,
  heroUrl: null,
  playMinutesTotal: 0,
  playMinutesToday: 0,
  isInstaller: false,
  customCoverPath: null,
  customCoverRev: null,
};

function ready(overrides: Partial<Extract<LibraryState, { phase: "ready" }>> = {}): LibraryState {
  return {
    phase: "ready",
    games: [GAME],
    stores: [],
    scanning: false,
    scanError: null,
    launch: { status: "idle" },
    ...overrides,
  };
}

describe("emptyKind", () => {
  it("maps loading", () => {
    expect(emptyKind({ phase: "loading" }, 0, "", false)).toBe("loading");
  });

  it("maps failed", () => {
    expect(emptyKind({ phase: "failed", message: "x" }, 0, "", false)).toBe("failed");
  });

  it("maps no games while scanning", () => {
    expect(emptyKind(ready({ games: [], scanning: true }), 0, "", false)).toBe("scanning");
  });

  it("maps no games after the scan", () => {
    expect(emptyKind(ready({ games: [] }), 0, "", false)).toBe("empty");
  });

  it("maps no games after a failed scan to the error", () => {
    expect(emptyKind(ready({ games: [], scanError: "database locked" }), 0, "", false)).toBe(
      "failed",
    );
  });

  it("maps an empty view", () => {
    expect(emptyKind(ready(), 0, "", false)).toBe("view-empty");
  });

  it("maps an empty folder view", () => {
    expect(emptyKind(ready(), 0, "", true)).toBe("folder-empty");
  });

  it("maps a search with no match", () => {
    expect(emptyKind(ready(), 0, "zzz", false)).toBe("no-match");
  });

  it("maps a search with no match inside a folder view", () => {
    expect(emptyKind(ready(), 0, "zzz", true)).toBe("no-match");
  });

  it("returns null when games are visible", () => {
    expect(emptyKind(ready(), 1, "", false)).toBeNull();
  });
});
