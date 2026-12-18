import type { IconName } from "@/types/common/icon";
import type { SyncState } from "@/types/sync";

/** Each state's words and icon; the rail never shows sync state by colour alone. */
export const SYNC_COPY: Record<SyncState, { label: string; icon: IconName }> = {
  idle: { label: "Synced", icon: "check" },
  syncing: { label: "Syncing…", icon: "refresh" },
  offline: { label: "Offline; changes wait here", icon: "cloud-off" },
  error: { label: "Sync failed", icon: "alert" },
  needsSignIn: { label: "Sign in to sync", icon: "log-in" },
  waitingForServer: { label: "Pulling only; changes wait for Lorestep", icon: "cloud" },
};

export const SYNC_NEVER = "Not synced yet";
