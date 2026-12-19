import { describe, expect, it } from "vitest";
import type { TreeRow } from "@/types/folders";
import { type TreeNav, treeNav } from "./tree-nav";

function makeRow(overrides: Partial<TreeRow> = {}): TreeRow {
  return {
    id: 1,
    parentId: null,
    name: "Folder",
    depth: 0,
    hasChildren: false,
    open: false,
    setSize: 1,
    posInSet: 1,
    ...overrides,
  };
}

describe("treeNav", () => {
  const closedParent = makeRow({ id: 1, hasChildren: true, open: false, setSize: 3, posInSet: 1 });
  const openParent = makeRow({ id: 2, hasChildren: true, open: true, setSize: 3, posInSet: 2 });
  const firstChild = makeRow({
    id: 3,
    parentId: 2,
    depth: 1,
    hasChildren: false,
    open: false,
    setSize: 2,
    posInSet: 1,
  });
  const secondChild = makeRow({
    id: 4,
    parentId: 2,
    depth: 1,
    hasChildren: false,
    open: false,
    setSize: 2,
    posInSet: 2,
  });
  const topLeaf = makeRow({ id: 5, hasChildren: false, open: false, setSize: 3, posInSet: 3 });
  const rows = [closedParent, openParent, firstChild, secondChild, topLeaf];

  it.each<{ name: string; key: string; index: number; expected: TreeNav | null }>([
    {
      name: "ArrowDown moves to next row",
      key: "ArrowDown",
      index: 0,
      expected: { type: "focus", id: 2 },
    },
    { name: "ArrowDown returns null at end", key: "ArrowDown", index: 4, expected: null },
    {
      name: "ArrowUp moves to previous row",
      key: "ArrowUp",
      index: 2,
      expected: { type: "focus", id: 2 },
    },
    { name: "ArrowUp returns null at start", key: "ArrowUp", index: 0, expected: null },
    { name: "Home focuses first row", key: "Home", index: 3, expected: { type: "focus", id: 1 } },
    { name: "End focuses last row", key: "End", index: 0, expected: { type: "focus", id: 5 } },
    {
      name: "ArrowRight opens closed parent",
      key: "ArrowRight",
      index: 0,
      expected: { type: "open", id: 1 },
    },
    {
      name: "ArrowRight focuses first child of open parent",
      key: "ArrowRight",
      index: 1,
      expected: { type: "focus", id: 3 },
    },
    { name: "ArrowRight ignores leaf", key: "ArrowRight", index: 2, expected: null },
    {
      name: "ArrowLeft closes open parent",
      key: "ArrowLeft",
      index: 1,
      expected: { type: "close", id: 2 },
    },
    {
      name: "ArrowLeft focuses parent from child",
      key: "ArrowLeft",
      index: 3,
      expected: { type: "focus", id: 2 },
    },
    {
      name: "ArrowLeft returns null on top-level closed parent",
      key: "ArrowLeft",
      index: 0,
      expected: null,
    },
    {
      name: "ArrowLeft returns null on top-level leaf",
      key: "ArrowLeft",
      index: 4,
      expected: null,
    },
    { name: "Enter selects row", key: "Enter", index: 2, expected: { type: "select", id: 3 } },
    { name: "Space selects row", key: " ", index: 1, expected: { type: "select", id: 2 } },
    { name: "unbound key returns null", key: "a", index: 1, expected: null },
  ])("$name", ({ key, index, expected }) => {
    expect(treeNav(key, rows, index)).toEqual(expected);
  });

  it("returns null when index is out of range or rows is empty", () => {
    expect(treeNav("ArrowDown", [], 0)).toBeNull();
    expect(treeNav("Enter", rows, -1)).toBeNull();
    expect(treeNav("Home", rows, 99)).toBeNull();
  });
});
