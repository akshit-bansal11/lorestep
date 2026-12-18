import { describe, expect, it } from "vitest";
import type { Folder, FoldersSnapshot, Membership } from "@/types/folders";
import {
  type FoldersAction,
  type FoldersState,
  foldersReducer,
  initialFoldersState,
} from "./folders-reducer";

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    id: 1,
    parentId: null,
    name: "Favorites",
    position: 0,
    ...overrides,
  };
}

function makeMembership(overrides: Partial<Membership> = {}): Membership {
  return {
    folderId: 1,
    gameId: 10,
    ...overrides,
  };
}

function makeSnapshot(overrides: Partial<FoldersSnapshot> = {}): FoldersSnapshot {
  return {
    folders: [],
    memberships: [],
    ...overrides,
  };
}

function makeReady(
  overrides: Partial<Extract<FoldersState, { phase: "ready" }>> = {},
): FoldersState {
  return {
    phase: "ready",
    folders: [],
    memberships: [],
    ...overrides,
  };
}

const folderA = makeFolder({ id: 1, name: "Playing" });
const folderB = makeFolder({ id: 2, parentId: 1, name: "Co-op", position: 1 });
const membershipA = makeMembership({ folderId: 1, gameId: 42 });
const initialSnapshot = makeSnapshot({ folders: [folderA], memberships: [membershipA] });
const updatedSnapshot = makeSnapshot({ folders: [folderA, folderB], memberships: [] });

describe("foldersReducer", () => {
  it("moves loading to ready with snapshot on loaded", () => {
    const next = foldersReducer(initialFoldersState, {
      type: "loaded",
      snapshot: initialSnapshot,
    });

    expect(next).toEqual(makeReady({ folders: [folderA], memberships: [membershipA] }));
  });

  it("moves loading to failed on loadFailed", () => {
    const next = foldersReducer(initialFoldersState, {
      type: "loadFailed",
      message: "db locked",
    });

    expect(next).toEqual({ phase: "failed", message: "db locked" });
  });

  it.each<FoldersAction>([{ type: "retry" }, { type: "changed", snapshot: initialSnapshot }])(
    "ignores %s while loading",
    (action) => {
      expect(foldersReducer(initialFoldersState, action)).toBe(initialFoldersState);
    },
  );

  it("moves failed to loading on retry", () => {
    const failed: FoldersState = { phase: "failed", message: "db locked" };

    expect(foldersReducer(failed, { type: "retry" })).toEqual({ phase: "loading" });
  });

  it.each<FoldersAction>([
    { type: "loaded", snapshot: initialSnapshot },
    { type: "loadFailed", message: "err" },
    { type: "changed", snapshot: updatedSnapshot },
  ])("ignores %s while failed", (action) => {
    const failed: FoldersState = { phase: "failed", message: "db locked" };

    expect(foldersReducer(failed, action)).toBe(failed);
  });

  it("replaces folders and memberships on changed while ready", () => {
    const ready = makeReady({ folders: [folderA], memberships: [membershipA] });

    const next = foldersReducer(ready, { type: "changed", snapshot: updatedSnapshot });

    expect(next).toEqual(makeReady({ folders: [folderA, folderB], memberships: [] }));
  });

  it.each<FoldersAction>([
    { type: "loaded", snapshot: initialSnapshot },
    { type: "loadFailed", message: "err" },
    { type: "retry" },
  ])("ignores %s while ready", (action) => {
    const ready = makeReady({ folders: [folderA], memberships: [membershipA] });

    expect(foldersReducer(ready, action)).toBe(ready);
  });
});
