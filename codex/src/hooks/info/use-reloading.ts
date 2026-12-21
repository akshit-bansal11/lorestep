import { useEffect, useState } from "react";
import { messageOf } from "@/lib/ipc/command-error";
import type { LoadState, Subscribe } from "@/types/info/hooks";

/**
 * Loads the value for `ids`, then loads it again whenever `subscribe` names one of them. `load`
 * and `subscribe` must be stable (module-level) functions.
 */
export function useReloading<T>(
  ids: readonly number[],
  load: (ids: number[]) => Promise<T>,
  subscribe: Subscribe,
): LoadState<T> {
  const key = ids.join(",");
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });

  useEffect(() => {
    const wanted = key === "" ? [] : key.split(",").map(Number);
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    const fail = (error: unknown) => {
      if (!cancelled) setState({ status: "failed", message: messageOf(error) });
    };
    const reload = () =>
      load(wanted).then((value) => {
        if (!cancelled) setState({ status: "ready", value });
      });

    // Listen first, then load: a change that lands in between still triggers a reload.
    async function start() {
      const off = await subscribe((changed) => {
        if (changed.some((id) => wanted.includes(id))) reload().catch(fail);
      });
      if (cancelled) {
        off();
        return;
      }
      unlisten = off;
      await reload();
    }

    start().catch(fail);
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [key, load, subscribe]);

  return state;
}
