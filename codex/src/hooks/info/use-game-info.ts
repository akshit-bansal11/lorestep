import { getGameInfo, onInfoChanged } from "@/lib/ipc/info";
import type { GameInfo } from "@/types/info";
import type { LoadState } from "@/types/info/hooks";
import { useReloading } from "./use-reloading";

const loadInfo = ([id = 0]: number[]) => getGameInfo(id);

/** One game's info; `null` until Lorestep has some. Refreshes when the app fetches it. */
export function useGameInfo(id: number): LoadState<GameInfo | null> {
  return useReloading([id], loadInfo, onInfoChanged);
}
