import { describe, expect, it } from "vitest";
import type { Folder, Membership } from "@/types/folders";
import { deleteSummary } from "./delete-summary";

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    id: 1,
    parentId: null,
    name: "Playing now",
    position: 1,
    ...overrides,
  };
}

function makeMembership(overrides: Partial<Membership> = {}): Membership {
  return {
    folderId: 1,
    gameId: 100,
    ...overrides,
  };
}

describe("deleteSummary", () => {
  const root = makeFolder({ id: 1, parentId: null, name: "Playing now" });
  const childA = makeFolder({ id: 2, parentId: 1, name: "Co-op" });
  const childB = makeFolder({ id: 3, parentId: 2, name: "Couch" });
  const other = makeFolder({ id: 4, parentId: null, name: "Backlog" });
  const folders = [root, childA, childB, other];

  it("summarizes a leaf folder with its distinct games", () => {
    const memberships = [
      makeMembership({ folderId: 3, gameId: 10 }),
      makeMembership({ folderId: 3, gameId: 20 }),
      makeMembership({ folderId: 4, gameId: 30 }),
    ];

    expect(deleteSummary(folders, memberships, 3)).toEqual({ subfolders: 0, games: 2 });
  });

  it("counts all descendants and deduplicates games ticked in parent and child", () => {
    const memberships = [
      makeMembership({ folderId: 1, gameId: 10 }),
      makeMembership({ folderId: 2, gameId: 10 }),
      makeMembership({ folderId: 3, gameId: 20 }),
      makeMembership({ folderId: 4, gameId: 30 }),
    ];

    expect(deleteSummary(folders, memberships, 1)).toEqual({ subfolders: 2, games: 2 });
  });
});
