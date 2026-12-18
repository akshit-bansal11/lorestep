import { useReloading } from "@/hooks/info/use-reloading";
import { onInfoChanged } from "@/lib/ipc/info";
import { runCheck } from "@/lib/ipc/run-check";
import type { RunCheckState } from "@/types/run-check";

const check = ([id = 0]: number[]) => runCheck(id);

/** Runs the check for one game, and again when its requirements arrive with its info. */
export function useRunCheck(id: number): RunCheckState {
  const state = useReloading([id], check, onInfoChanged);
  return state.status === "ready" ? state.value : state;
}
