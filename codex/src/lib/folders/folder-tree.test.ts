import { describe, expect, it } from "vitest";
import type { Folder } from "@/types/folders";
import {
  ancestorIds,
  folderPath,
  moveTargets,
  sortFolders,
  subtreeIds,
  treeRows,
} from "./folder-tree";

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    id: 1,
    parentId: null,
    name: "Playing now",
    position: 1,
    ...overrides,
  };
}

describe("sortFolders", () => {
  it("orders by position, then numeric base-sensitive name, then id", () => {
    const pos2 = makeFolder({ id: 1, name: "Alpha", position: 2 });
    const name10 = makeFolder({ id: 2, name: "Run 10", position: 1 });
    const name2 = makeFolder({ id: 3, name: "run 2", position: 1 });
    const tieId20 = makeFolder({ id: 20, name: "Co-op", position: 1 });
    const tieId5 = makeFolder({ id: 5, name: "co-op", position: 1 });
    const input = [pos2, name10, tieId20, name2, tieId5];
    const snapshot = [...input];

    const sorted = sortFolders(input);

    expect(sorted).toEqual([tieId5, tieId20, name2, name10, pos2]);
    expect(sorted).not.toBe(input);
    expect(input).toEqual(snapshot);
  });
});

describe("treeRows", () => {
  const root1 = makeFolder({ id: 1, parentId: null, name: "Playing now", position: 1 });
  const child1 = makeFolder({ id: 2, parentId: 1, name: "Co-op", position: 1 });
  const grandchild = makeFolder({ id: 3, parentId: 2, name: "Couch", position: 1 });
  const child2 = makeFolder({ id: 4, parentId: 1, name: "Solo", position: 2 });
  const root2 = makeFolder({ id: 5, parentId: null, name: "Backlog", position: 2 });
  const folders = [grandchild, root2, child2, root1, child1];

  it("hides children of closed parents and reports setSize and posInSet", () => {
    expect(treeRows(folders, new Set())).toEqual([
      {
        id: 1,
        parentId: null,
        name: "Playing now",
        depth: 0,
        hasChildren: true,
        open: false,
        setSize: 2,
        posInSet: 1,
      },
      {
        id: 5,
        parentId: null,
        name: "Backlog",
        depth: 0,
        hasChildren: false,
        open: false,
        setSize: 2,
        posInSet: 2,
      },
    ]);
  });

  it("expands two-level and three-level branches for open parents in sorted order", () => {
    expect(treeRows(folders, new Set([1]))).toEqual([
      {
        id: 1,
        parentId: null,
        name: "Playing now",
        depth: 0,
        hasChildren: true,
        open: true,
        setSize: 2,
        posInSet: 1,
      },
      {
        id: 2,
        parentId: 1,
        name: "Co-op",
        depth: 1,
        hasChildren: true,
        open: false,
        setSize: 2,
        posInSet: 1,
      },
      {
        id: 4,
        parentId: 1,
        name: "Solo",
        depth: 1,
        hasChildren: false,
        open: false,
        setSize: 2,
        posInSet: 2,
      },
      {
        id: 5,
        parentId: null,
        name: "Backlog",
        depth: 0,
        hasChildren: false,
        open: false,
        setSize: 2,
        posInSet: 2,
      },
    ]);

    expect(treeRows(folders, new Set([1, 2]))).toEqual([
      {
        id: 1,
        parentId: null,
        name: "Playing now",
        depth: 0,
        hasChildren: true,
        open: true,
        setSize: 2,
        posInSet: 1,
      },
      {
        id: 2,
        parentId: 1,
        name: "Co-op",
        depth: 1,
        hasChildren: true,
        open: true,
        setSize: 2,
        posInSet: 1,
      },
      {
        id: 3,
        parentId: 2,
        name: "Couch",
        depth: 2,
        hasChildren: false,
        open: false,
        setSize: 1,
        posInSet: 1,
      },
      {
        id: 4,
        parentId: 1,
        name: "Solo",
        depth: 1,
        hasChildren: false,
        open: false,
        setSize: 2,
        posInSet: 2,
      },
      {
        id: 5,
        parentId: null,
        name: "Backlog",
        depth: 0,
        hasChildren: false,
        open: false,
        setSize: 2,
        posInSet: 2,
      },
    ]);
  });

  it("treats an orphan parentId as top level", () => {
    const orphan = makeFolder({ id: 9, parentId: 999, name: "Orphan", position: 1 });

    expect(treeRows([orphan], new Set())).toEqual([
      {
        id: 9,
        parentId: null,
        name: "Orphan",
        depth: 0,
        hasChildren: false,
        open: false,
        setSize: 1,
        posInSet: 1,
      },
    ]);
  });

  it("terminates on a two-folder cycle", () => {
    const first = makeFolder({ id: 1, parentId: 2, name: "First", position: 1 });
    const second = makeFolder({ id: 2, parentId: 1, name: "Second", position: 2 });

    expect(treeRows([first, second], new Set([1, 2]))).toEqual([]);
  });
});

describe("subtreeIds, ancestorIds, and folderPath", () => {
  const root = makeFolder({ id: 1, parentId: null, name: "Playing now", position: 1 });
  const child = makeFolder({ id: 2, parentId: 1, name: "Co-op", position: 1 });
  const grandchild = makeFolder({ id: 3, parentId: 2, name: "Couch", position: 1 });
  const sibling = makeFolder({ id: 4, parentId: 1, name: "Solo", position: 2 });
  const folders = [root, child, grandchild, sibling];

  it("collects self and every descendant in subtreeIds", () => {
    expect(subtreeIds(folders, 1)).toEqual(new Set([1, 2, 3, 4]));
    expect(subtreeIds(folders, 2)).toEqual(new Set([2, 3]));
    expect(subtreeIds(folders, 999)).toEqual(new Set());
  });

  it("returns nearest-first ancestors excluding self", () => {
    expect(ancestorIds(folders, 3)).toEqual([2, 1]);
    expect(ancestorIds(folders, 1)).toEqual([]);
    expect(ancestorIds(folders, 999)).toEqual([]);
  });

  it("terminates on a two-folder cycle for subtreeIds and ancestorIds", () => {
    const first = makeFolder({ id: 1, parentId: 2, name: "First" });
    const second = makeFolder({ id: 2, parentId: 1, name: "Second" });

    expect(subtreeIds([first, second], 1)).toEqual(new Set([1, 2]));
    expect(ancestorIds([first, second], 1)).toEqual([2]);
  });

  it("formats folderPath with slash separators and returns empty string when missing", () => {
    expect(folderPath(folders, 1)).toBe("Playing now");
    expect(folderPath(folders, 2)).toBe("Playing now / Co-op");
    expect(folderPath(folders, 3)).toBe("Playing now / Co-op / Couch");
    expect(folderPath(folders, 999)).toBe("");
  });
});

describe("moveTargets", () => {
  const root1 = makeFolder({ id: 1, parentId: null, name: "Playing now", position: 1 });
  const child = makeFolder({ id: 2, parentId: 1, name: "Co-op", position: 1 });
  const grandchild = makeFolder({ id: 3, parentId: 2, name: "Couch", position: 1 });
  const sibling = makeFolder({ id: 4, parentId: 1, name: "Solo", position: 2 });
  const root2 = makeFolder({ id: 5, parentId: null, name: "Backlog", position: 2 });
  const folders = [root1, child, grandchild, sibling, root2];

  it("lists Top level first and excludes self, descendants, and current parent for nested folders", () => {
    expect(moveTargets(folders, 2)).toEqual([
      { id: null, label: "Top level" },
      { id: 4, label: "Playing now / Solo" },
      { id: 5, label: "Backlog" },
    ]);
  });

  it("omits Top level when the folder is already top level", () => {
    expect(moveTargets(folders, 1)).toEqual([{ id: 5, label: "Backlog" }]);
  });
});
