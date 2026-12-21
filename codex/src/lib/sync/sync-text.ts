import { SYNC_COPY, SYNC_NEVER } from "@/constants/sync-copy";
import type { SyncStatus } from "@/types/sync";

/** "Synced 14:05", "Syncing…", "Sign in to sync"; `time` formats an epoch ms clock time. */
export function syncText(status: SyncStatus, time: (ms: number) => string): string {
  if (status.state !== "idle") return SYNC_COPY[status.state].label;
  if (status.lastSyncedAt === null) return SYNC_NEVER;
  return `${SYNC_COPY.idle.label} ${time(status.lastSyncedAt)}`;
}
