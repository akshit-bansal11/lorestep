import { HIDE_LABEL, UNHIDE_LABEL } from "@/constants/browse-copy";
import { CHANGE_COVER_LABEL, RESET_COVER_LABEL } from "@/constants/cover-copy";
import { EDIT_GAME_LABEL, REMOVE_GAME_LABEL } from "@/constants/custom-copy";
import { INSTALL_LABEL, UNINSTALL_LABEL } from "@/constants/library-copy";
import {
  ADD_TO_FOLDER,
  MENU_INDENT,
  NO_FOLDERS_MENU,
  PLAY_ACCELERATOR,
  RATING_MENU,
} from "@/constants/menu-copy";
import { checklistRows } from "@/lib/folders/checklist-rows";
import { isHandoffPlatform } from "@/lib/library/is-handoff-platform";
import type { Folder, Membership } from "@/types/folders";
import type { Game } from "@/types/library";
import type { GameMenuActions, MenuSpec } from "@/types/shell/menu";
import { playLabel } from "./play-label";
import { parseRating, ratingOptions } from "./rating";

function folderItems(
  game: Game,
  folders: readonly Folder[],
  memberships: readonly Membership[],
  actions: GameMenuActions,
): MenuSpec[] {
  const rows = checklistRows(folders, "");
  if (rows.length === 0) return [{ kind: "item", text: NO_FOLDERS_MENU, enabled: false }];
  return rows.map((row): MenuSpec => {
    const checked = memberships.some((m) => m.folderId === row.id && m.gameId === game.id);
    return {
      kind: "check",
      text: `${MENU_INDENT.repeat(row.depth)}${row.label}`,
      checked,
      run: () => actions.setMembership(row.id, game.id, !checked),
    };
  });
}

function ratingItems(game: Game, actions: GameMenuActions): MenuSpec[] {
  const current = game.rating === null ? "" : String(game.rating);
  return ratingOptions().map(
    (option): MenuSpec => ({
      kind: "check",
      text: option.label,
      checked: option.value === current,
      run: () => actions.setRating(game.id, parseRating(option.value)),
    }),
  );
}

/** Edit and Remove, for hand-added games only. */
function customItems(game: Game, actions: GameMenuActions): MenuSpec[] {
  if (game.platform !== "custom") return [];
  return [
    { kind: "separator" },
    { kind: "item", text: EDIT_GAME_LABEL, run: () => actions.edit(game.id) },
    { kind: "item", text: REMOVE_GAME_LABEL, run: () => actions.remove(game.id) },
  ];
}

// Only stores with a hand-off get Install or Uninstall; the rest, and games you added, get none.
function storeInstallItems(game: Game, actions: GameMenuActions): MenuSpec[] {
  if (!isHandoffPlatform(game.platform)) return [];
  return game.installDir === null
    ? [{ kind: "item", text: INSTALL_LABEL, run: () => actions.install(game.id) }]
    : [{ kind: "item", text: UNINSTALL_LABEL, run: () => actions.uninstall(game.id) }];
}

/** Right-click menu for a game tile or table row. */
export function gameMenu(
  game: Game,
  folders: readonly Folder[],
  memberships: readonly Membership[],
  actions: GameMenuActions,
): MenuSpec[] {
  return [
    {
      kind: "item",
      text: playLabel(game),
      enabled: game.installDir !== null,
      accelerator: PLAY_ACCELERATOR,
      run: () => actions.play(game.id),
    },
    ...storeInstallItems(game, actions),
    { kind: "separator" },
    {
      kind: "submenu",
      text: ADD_TO_FOLDER,
      items: folderItems(game, folders, memberships, actions),
    },
    { kind: "submenu", text: RATING_MENU, items: ratingItems(game, actions) },
    { kind: "item", text: CHANGE_COVER_LABEL, run: () => actions.changeCover(game.id) },
    {
      kind: "item",
      text: RESET_COVER_LABEL,
      enabled: game.customCoverPath !== null,
      run: () => actions.resetCover(game.id),
    },
    { kind: "separator" },
    {
      kind: "item",
      text: game.hidden ? UNHIDE_LABEL : HIDE_LABEL,
      run: () => actions.setHidden(game.id, !game.hidden),
    },
    ...customItems(game, actions),
  ];
}
