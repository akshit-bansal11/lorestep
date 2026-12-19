/** Mirrors the app's `SyncState`. */
export type SyncState =
  | "idle"
  | "syncing"
  | "offline"
  | "error"
  | "needsSignIn"
  | "waitingForServer";

/** Mirrors the app's `SyncStatus`, the `sync://status` payload. Never holds a token. */
export interface SyncStatus {
  state: SyncState;
  /** Epoch ms of the last successful sync. */
  lastSyncedAt: number | null;
  message: string | null;
}
