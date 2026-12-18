// Every Rust command takes FLAT parameters named exactly as the keys sent here.
import { invoke } from "@tauri-apps/api/core";
import type { CustomFields, PickedGame } from "@/types/custom";
import type { Game } from "@/types/library";

/** Opens the native file dialog; `null` when the user cancels. */
export const pickGameFile = () => invoke<PickedGame | null>("pick_game_file");

export const addCustomGame = (fields: CustomFields) => invoke<Game>("add_custom_game", { fields });

export const getCustomGame = (id: number) => invoke<CustomFields>("get_custom_game", { id });

export const updateCustomGame = (id: number, fields: CustomFields) =>
  invoke<Game>("update_custom_game", { id, fields });

export const removeCustomGame = (id: number) => invoke<void>("remove_custom_game", { id });
