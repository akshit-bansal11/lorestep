import { RUN_INSTALLER_LABEL } from "@/constants/custom-copy";
import { PLAY_LABEL } from "@/constants/labels";
import type { Game } from "@/types/library";

/** The primary action's name: a hand-added `.msi` runs its installer, every other game plays. */
export function playLabel(game: Game): string {
  return game.isInstaller ? RUN_INSTALLER_LABEL : PLAY_LABEL;
}
