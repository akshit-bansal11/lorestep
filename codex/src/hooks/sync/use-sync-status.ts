import { useEffect, useState } from "react";
import { messageOf } from "@/lib/ipc/command-error";
import { onSyncStatus, syncStatus } from "@/lib/ipc/sync";
import type { SyncStatus } from "@/types/sync";

/** The sync status; `null` until the first answer. */
export function useSyncStatus(): SyncStatus | null {
  const [status, setStatus] = useState<SyncStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    let heard = false;
    let unlisten: (() => void) | null = null;

    // Listen first, then ask; an event that lands first is newer than the answer.
    async function start() {
      const off = await onSyncStatus((next) => {
        heard = true;
        setStatus(next);
      });
      if (cancelled) {
        off();
        return;
      }
      unlisten = off;
      const current = await syncStatus();
      if (!cancelled && !heard) setStatus(current);
    }

    // A status that cannot be read shows as an error; sync itself carries on.
    start().catch((error: unknown) => {
      if (!cancelled) setStatus({ state: "error", lastSyncedAt: null, message: messageOf(error) });
    });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  return status;
}
