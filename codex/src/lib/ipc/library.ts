// Every Rust command takes FLAT parameters named exactly as the keys sent here.
// One of the lib/ipc files, the only place that imports @tauri-apps/api.
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { LIBRARY_CHANGED_EVENT, STORES_EVENT } from "@/constants/library";
import type { Game, Handoff, StoreStatus } from "@/types/library";

export const getLibrary = () => invoke<Game[]>("get_library");

export const rescan = () => invoke<void>("rescan");

export const launchGame = (id: number) => invoke<void>("launch_game", { id });

export const installGame = (id: number) => invoke<Handoff>("install_game", { id });

export const uninstallGame = (id: number) => invoke<Handoff>("uninstall_game", { id });

export const setRating = (id: number, rating: number | null) =>
  invoke<Game>("set_rating", { id, rating });

export const setHidden = (id: number, hidden: boolean) =>
  invoke<Game>("set_hidden", { id, hidden });

export const getSetting = (key: string) => invoke<string | null>("get_setting", { key });

export const setSetting = (key: string, value: string) =>
  invoke<void>("set_setting", { key, value });

export const onLibraryChanged = (cb: (games: Game[]) => void): Promise<UnlistenFn> =>
  listen<Game[]>(LIBRARY_CHANGED_EVENT, (e) => cb(e.payload));

export const onStores = (cb: (stores: StoreStatus[]) => void): Promise<UnlistenFn> =>
  listen<StoreStatus[]>(STORES_EVENT, (e) => cb(e.payload));

/** Opens the native image dialog and sets the chosen file as the cover; `null` when cancelled. */
export const setCover = (id: number) => invoke<Game | null>("set_cover", { id });

export const resetCover = (id: number) => invoke<Game>("reset_cover", { id });
