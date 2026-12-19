import { describe, expect, it } from "vitest";
import type { Game, StoreStatus } from "@/types/library";
import {
  initialState,
  type LibraryAction,
  type LibraryState,
  libraryReducer,
} from "./library-reducer";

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
    coverUrl: null,
    heroUrl: null,
    playMinutesTotal: 0,
    playMinutesToday: 0,
    isInstaller: false,
    customCoverPath: null,
    customCoverRev: null,
    ...overrides,
  };
}

function makeReady(
  overrides: Partial<Extract<LibraryState, { phase: "ready" }>> = {},
): LibraryState {
  return {
    phase: "ready",
    games: [],
    stores: [],
    scanning: false,
    scanError: null,
    launch: { status: "idle" },
    ...overrides,
  };
}

const zeta = makeGame({ id: 1, title: "Zeta Run" });
const alpha = makeGame({ id: 2, title: "Alpha Drift" });
const steamOk: StoreStatus = { platform: "steam", error: null };

describe("libraryReducer", () => {
  it("moves loading to ready with sorted games and scanning on loaded", () => {
    const next = libraryReducer(initialState, { type: "loaded", games: [zeta, alpha] });

    expect(next).toEqual(makeReady({ games: [alpha, zeta], scanning: true }));
  });

  it("moves loading to failed on loadFailed", () => {
    const next = libraryReducer(initialState, { type: "loadFailed", message: "db locked" });

    expect(next).toEqual({ phase: "failed", message: "db locked" });
  });

  it.each<LibraryAction>([
    { type: "changed", games: [alpha] },
    { type: "gameUpdated", game: alpha },
    { type: "gameSaved", game: alpha },
    { type: "gameRemoved", id: 1 },
    { type: "stores", stores: [steamOk] },
    { type: "scanStarted" },
    { type: "scanFailed", message: "scan busy" },
    { type: "launchStarted", id: 1 },
    { type: "launchFinished" },
    { type: "launchFailed", id: 1, message: "gone" },
  ])("ignores %s while loading", (action) => {
    expect(libraryReducer(initialState, action)).toBe(initialState);
  });

  it("ignores a second loaded", () => {
    const ready = makeReady({ games: [alpha] });

    expect(libraryReducer(ready, { type: "loaded", games: [zeta] })).toBe(ready);
  });

  it("ignores loadFailed while ready", () => {
    const ready = makeReady({ games: [alpha] });

    expect(libraryReducer(ready, { type: "loadFailed", message: "db locked" })).toBe(ready);
  });

  it.each<LibraryAction>([
    { type: "loaded", games: [alpha] },
    { type: "loadFailed", message: "err" },
    { type: "changed", games: [alpha] },
    { type: "gameUpdated", game: alpha },
    { type: "gameSaved", game: alpha },
    { type: "gameRemoved", id: 1 },
    { type: "stores", stores: [steamOk] },
    { type: "scanStarted" },
    { type: "scanFailed", message: "err" },
    { type: "launchStarted", id: 1 },
    { type: "launchFinished" },
    { type: "launchFailed", id: 1, message: "err" },
  ])("ignores %s while failed", (action) => {
    const failed: LibraryState = { phase: "failed", message: "db locked" };

    expect(libraryReducer(failed, action)).toBe(failed);
  });

  it("replaces games sorted on changed", () => {
    const next = libraryReducer(makeReady({ games: [alpha] }), {
      type: "changed",
      games: [zeta, alpha],
    });

    expect(next).toEqual(makeReady({ games: [alpha, zeta] }));
  });

  it("replaces a matching game in place without re-sorting on gameUpdated", () => {
    const renamedZeta = makeGame({ id: 1, title: "Aardvark", rating: 8 });
    const state = makeReady({ games: [alpha, zeta] });

    const next = libraryReducer(state, { type: "gameUpdated", game: renamedZeta });

    expect(next).toEqual(makeReady({ games: [alpha, renamedZeta] }));
  });

  it("ignores gameUpdated for an unknown id", () => {
    const unknown = makeGame({ id: 99, title: "Unknown" });
    const state = makeReady({ games: [alpha, zeta] });

    expect(libraryReducer(state, { type: "gameUpdated", game: unknown })).toBe(state);
  });

  it("adds a saved game and sorts it in on gameSaved", () => {
    const state = makeReady({ games: [alpha, zeta] });
    const middle = makeGame({ id: 3, title: "Mid Quest" });

    const next = libraryReducer(state, { type: "gameSaved", game: middle });

    expect(next).toEqual(makeReady({ games: [alpha, middle, zeta] }));
  });

  it("replaces and re-sorts an edited game on gameSaved", () => {
    const state = makeReady({ games: [alpha, zeta] });
    const renamed = makeGame({ id: 2, title: "Zzz Last" });

    const next = libraryReducer(state, { type: "gameSaved", game: renamed });

    expect(next).toEqual(makeReady({ games: [zeta, renamed] }));
  });

  it("drops the game on gameRemoved and ignores an unknown id", () => {
    const state = makeReady({ games: [alpha, zeta] });

    expect(libraryReducer(state, { type: "gameRemoved", id: 2 })).toEqual(
      makeReady({ games: [zeta] }),
    );
    expect(libraryReducer(state, { type: "gameRemoved", id: 99 })).toEqual(state);
  });

  it("sets stores and clears scanning and scanError on stores", () => {
    const state = makeReady({ scanning: true, scanError: "old" });

    const next = libraryReducer(state, { type: "stores", stores: [steamOk] });

    expect(next).toEqual(makeReady({ stores: [steamOk] }));
  });

  it("sets scanning on scanStarted", () => {
    const next = libraryReducer(makeReady(), { type: "scanStarted" });

    expect(next).toEqual(makeReady({ scanning: true }));
  });

  it("clears scanning and keeps the error on scanFailed", () => {
    const next = libraryReducer(makeReady({ scanning: true }), {
      type: "scanFailed",
      message: "scan busy",
    });

    expect(next).toEqual(makeReady({ scanError: "scan busy" }));
  });

  it("starts a launch from idle", () => {
    const next = libraryReducer(makeReady(), { type: "launchStarted", id: 7 });

    expect(next).toEqual(makeReady({ launch: { status: "launching", id: 7 } }));
  });

  it("starts a launch from failed", () => {
    const state = makeReady({ launch: { status: "failed", id: 3, message: "gone" } });

    const next = libraryReducer(state, { type: "launchStarted", id: 7 });

    expect(next).toEqual(makeReady({ launch: { status: "launching", id: 7 } }));
  });

  it("ignores launchStarted while launching", () => {
    const state = makeReady({ launch: { status: "launching", id: 3 } });

    expect(libraryReducer(state, { type: "launchStarted", id: 7 })).toBe(state);
  });

  it("returns to idle on launchFinished", () => {
    const state = makeReady({ launch: { status: "launching", id: 3 } });

    const next = libraryReducer(state, { type: "launchFinished" });

    expect(next).toEqual(makeReady());
  });

  it("keeps the message on launchFailed", () => {
    const state = makeReady({ launch: { status: "launching", id: 3 } });

    const next = libraryReducer(state, { type: "launchFailed", id: 3, message: "exe missing" });

    expect(next).toEqual(
      makeReady({ launch: { status: "failed", id: 3, message: "exe missing" } }),
    );
  });

  it("ignores launchFinished when not launching", () => {
    const state = makeReady();

    expect(libraryReducer(state, { type: "launchFinished" })).toBe(state);
  });

  it("ignores launchFailed when not launching", () => {
    const state = makeReady();

    expect(libraryReducer(state, { type: "launchFailed", id: 3, message: "exe missing" })).toBe(
      state,
    );
  });
});
