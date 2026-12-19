// One of the lib/ipc files, the only place that imports @tauri-apps/api.
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { INFO_CHANGED_EVENT, PRICES_CHANGED_EVENT } from "@/constants/info";
import type { GameInfo, PriceEntry } from "@/types/info";

export const getGameInfo = (id: number) => invoke<GameInfo | null>("get_game_info", { id });

export const getGamePrices = (ids: number[]) => invoke<PriceEntry[]>("get_game_prices", { ids });

export const openPricePage = (id: number) => invoke<void>("open_price_page", { id });

/** Fires with the ids of games whose info was just fetched. */
export const onInfoChanged = (cb: (ids: number[]) => void): Promise<UnlistenFn> =>
  listen<number[]>(INFO_CHANGED_EVENT, (e) => cb(e.payload));

/** Fires with the ids of games whose prices were just fetched. */
export const onPricesChanged = (cb: (ids: number[]) => void): Promise<UnlistenFn> =>
  listen<number[]>(PRICES_CHANGED_EVENT, (e) => cb(e.payload));
