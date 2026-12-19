import { getGamePrices, onPricesChanged } from "@/lib/ipc/info";
import type { PriceEntry } from "@/types/info";
import type { LoadState } from "@/types/info/hooks";
import { useReloading } from "./use-reloading";

/** The prices of `ids`; refreshes as the app fetches them. */
export function useGamePrices(ids: readonly number[]): LoadState<PriceEntry[]> {
  return useReloading(ids, getGamePrices, onPricesChanged);
}
