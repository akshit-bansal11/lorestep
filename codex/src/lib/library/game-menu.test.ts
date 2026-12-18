import { describe, expect, it, vi } from "vitest";
import type { Game } from "@/types/library";
import type { GameMenuActions, MenuSpec } from "@/types/shell/menu";
import { gameMenu } from "./game-menu";

const GAME: Game = {
  id: 7,
  platform: "steam",
  platformId: "70",
  title: "Half-Life",
  installDir: null,
  sizeBytes: null,
  rating: 6,
  hidden: false,
  coverUrl: null,
  heroUrl: null,
  playMinutesTotal: 0,
  playMinutesToday: 0,
  isInstaller: false,
  customCoverPath: null,
  customCoverRev: null,
};

function actions(): GameMenuActions {
  return {
    play: vi.fn(),
    install: vi.fn(),
    uninstall: vi.fn(),
    setMembership: vi.fn(),
    setRating: vi.fn(),
    setHidden: vi.fn(),
    edit: vi.fn(),
    remove: vi.fn(),
    changeCover: vi.fn(),
    resetCover: vi.fn(),
  };
}

function submenu(items: MenuSpec[], index: number): MenuSpec[] {
  const spec = items[index];
  if (spec?.kind !== "submenu") throw new Error(`item ${index} is not a submenu`);
  return spec.items;
}

describe("gameMenu", () => {
  it("disables Play for a game that is not installed", () => {
    expect(gameMenu(GAME, [], [], actions())[0]).toMatchObject({ kind: "item", enabled: false });
  });

  it("checks member folders and toggles membership off", () => {
    const acts = actions();
    const folders = [
      { id: 1, parentId: null, name: "RPG", position: 0 },
      { id: 2, parentId: null, name: "Shooters", position: 1 },
    ];
    const items = submenu(gameMenu(GAME, folders, [{ folderId: 2, gameId: 7 }], acts), 3);
    expect(items.map((item) => item.kind === "check" && item.checked)).toEqual([false, true]);
    const shooters = items[1];
    if (shooters?.kind === "check") shooters.run();
    expect(acts.setMembership).toHaveBeenCalledWith(2, 7, false);
  });

  it("shows a disabled placeholder when there are no folders", () => {
    expect(submenu(gameMenu(GAME, [], [], actions()), 3)).toEqual([
      expect.objectContaining({ kind: "item", enabled: false }),
    ]);
  });

  it("checks the current rating and clears it with Not rated", () => {
    const acts = actions();
    const items = submenu(gameMenu(GAME, [], [], acts), 4);
    expect(items.filter((item) => item.kind === "check" && item.checked)).toHaveLength(1);
    const notRated = items[0];
    if (notRated?.kind === "check") notRated.run();
    expect(acts.setRating).toHaveBeenCalledWith(7, null);
  });

  it("offers Install for a game that is not installed", () => {
    const acts = actions();
    const item = gameMenu(GAME, [], [], acts)[1];
    if (item?.kind === "item") item.run?.();
    expect(acts.install).toHaveBeenCalledWith(7);
  });

  it("offers Uninstall for an installed game and never installs it", () => {
    const acts = actions();
    const item = gameMenu({ ...GAME, installDir: "C:\\Games\\Test" }, [], [], acts)[1];
    if (item?.kind === "item") item.run?.();
    expect(acts.uninstall).toHaveBeenCalledWith(7);
    expect(acts.install).not.toHaveBeenCalled();
  });

  it("adds Edit and Remove only for hand-added games", () => {
    const acts = actions();
    const custom = gameMenu({ ...GAME, platform: "custom" }, [], [], acts);
    const [edit, remove] = custom.slice(-2);
    if (edit?.kind === "item") edit.run?.();
    if (remove?.kind === "item") remove.run?.();
    expect(acts.edit).toHaveBeenCalledWith(7);
    expect(acts.remove).toHaveBeenCalledWith(7);
    // Custom games gain a separator, Edit and Remove but lose the store Install item.
    expect(gameMenu(GAME, [], [], acts)).toHaveLength(custom.length - 2);
  });

  it("never offers Install or Uninstall for a store without a hand-off", () => {
    const acts = actions();
    for (const spec of gameMenu({ ...GAME, platform: "ubisoft" }, [], [], acts)) {
      if (spec.kind === "item") spec.run?.();
    }
    expect(acts.install).not.toHaveBeenCalled();
    expect(acts.uninstall).not.toHaveBeenCalled();
  });

  it("never offers Install or Uninstall for a hand-added game", () => {
    const acts = actions();
    for (const installDir of [null, "C:\\Games\\Mine"]) {
      for (const spec of gameMenu({ ...GAME, platform: "custom", installDir }, [], [], acts)) {
        if (spec.kind === "item") spec.run?.();
      }
    }
    expect(acts.install).not.toHaveBeenCalled();
    expect(acts.uninstall).not.toHaveBeenCalled();
  });

  it("names the primary item Run installer for an .msi", () => {
    const items = gameMenu({ ...GAME, platform: "custom", isInstaller: true }, [], [], actions());
    expect(items[0]).toMatchObject({ kind: "item", text: "Run installer" });
  });

  it("offers Change cover always and Reset cover only with a custom cover", () => {
    const acts = actions();
    const find = (game: Game, text: string) =>
      gameMenu(game, [], [], acts).find((item) => item.kind === "item" && item.text === text);

    const change = find(GAME, "Change cover…");
    if (change?.kind === "item") change.run?.();
    expect(acts.changeCover).toHaveBeenCalledWith(7);
    expect(find(GAME, "Reset cover")).toMatchObject({ enabled: false });
    expect(find({ ...GAME, customCoverPath: "C:/c/7.png" }, "Reset cover")).toMatchObject({
      enabled: true,
    });
  });

  it("offers Unhide for a hidden game", () => {
    const acts = actions();
    const last = gameMenu({ ...GAME, hidden: true }, [], [], acts).at(-1);
    if (last?.kind === "item") last.run?.();
    expect(acts.setHidden).toHaveBeenCalledWith(7, false);
  });
});
