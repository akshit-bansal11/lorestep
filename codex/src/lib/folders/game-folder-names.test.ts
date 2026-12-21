import { describe, expect, it } from "vitest";
import { gameFolderNames } from "./game-folder-names";

const FOLDERS = [
  { id: 1, parentId: null, name: "RPG", position: 0 },
  { id: 2, parentId: null, name: "Co-op", position: 1 },
];

describe("gameFolderNames", () => {
  it("lists only the folders the game is in", () => {
    const memberships = [
      { folderId: 2, gameId: 5 },
      { folderId: 1, gameId: 6 },
    ];
    expect(gameFolderNames(5, FOLDERS, memberships)).toEqual([{ id: 2, name: "Co-op" }]);
  });
  it("is empty for a game in no folder", () => {
    expect(gameFolderNames(9, FOLDERS, [])).toEqual([]);
  });
});
