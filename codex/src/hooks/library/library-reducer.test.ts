import { describe, expect, it } from "vitest";
import type { Game, StoreStatus } from "@/types/library";
import { initialState, type LibraryState, libraryReducer } from "./library-reducer";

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

  it("ignores changed while loading", () => {
    const next = libraryReducer(initialState, { type: "changed", games: [alpha] });

    expect(next).toBe(initialState);
  });

  it("ignores a second loaded", () => {
    const ready = makeReady({ games: [alpha] });

    expect(libraryReducer(ready, { type: "loaded", games: [zeta] })).toBe(ready);
  });

  it("ignores every action once failed", () => {
    const failed: LibraryState = { phase: "failed", message: "db locked" };

    expect(libraryReducer(failed, { type: "loaded", games: [alpha] })).toBe(failed);
  });

  it("replaces games sorted on changed", () => {
    const next = libraryReducer(makeReady({ games: [alpha] }), {
      type: "changed",
      games: [zeta, alpha],
    });

    expect(next).toEqual(makeReady({ games: [alpha, zeta] }));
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
});
