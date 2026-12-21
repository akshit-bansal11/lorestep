import { describe, expect, it } from "vitest";
import type { Folder } from "@/types/folders";
import { checklistRows } from "./checklist-rows";

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    id: 1,
    parentId: null,
    name: "Playing now",
    position: 1,
    ...overrides,
  };
}

describe("checklistRows", () => {
  const playing = makeFolder({ id: 1, parentId: null, name: "Playing now", position: 1 });
  const coop = makeFolder({ id: 2, parentId: 1, name: "Co-op", position: 1 });
  const ete = makeFolder({ id: 3, parentId: 1, name: "Été", position: 2 });
  const backlog = makeFolder({ id: 4, parentId: null, name: "Backlog", position: 2 });
  const folders = [backlog, coop, ete, playing];

  it("returns every folder in tree order with depth when query is empty or blank", () => {
    const expected = [
      { id: 1, label: "Playing now", depth: 0 },
      { id: 2, label: "Co-op", depth: 1 },
      { id: 3, label: "Été", depth: 1 },
      { id: 4, label: "Backlog", depth: 0 },
    ];

    expect(checklistRows(folders, "")).toEqual(expected);
    expect(checklistRows(folders, "   ")).toEqual(expected);
  });

  it("matches against folderPath at depth 0", () => {
    expect(checklistRows(folders, "co-op")).toEqual([
      { id: 2, label: "Playing now / Co-op", depth: 0 },
    ]);
  });

  it("folds accents and requires every whitespace-separated term", () => {
    expect(checklistRows(folders, "ete")).toEqual([
      { id: 3, label: "Playing now / Été", depth: 0 },
    ]);
    expect(checklistRows(folders, "  playing   co-op ")).toEqual([
      { id: 2, label: "Playing now / Co-op", depth: 0 },
    ]);
  });

  it("returns an empty array when nothing matches", () => {
    expect(checklistRows(folders, "missing")).toEqual([]);
  });
});
