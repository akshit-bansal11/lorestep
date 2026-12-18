import { useEffect, useState } from "react";
import { messageOf } from "@/lib/ipc/command-error";
import { runCheck } from "@/lib/ipc/run-check";
import type { RunCheckState } from "@/types/run-check";

/** Runs the check for one game; the caller keys the component by game id so state resets. */
export function useRunCheck(id: number): RunCheckState {
  const [state, setState] = useState<RunCheckState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    runCheck(id)
      .then((result) => {
        if (!cancelled) setState(result);
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: "failed", message: messageOf(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);
  return state;
}
