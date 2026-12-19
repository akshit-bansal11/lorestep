// One of the lib/ipc files, the only place that imports @tauri-apps/api.
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { SYNC_STATUS_EVENT } from "@/constants/sync";
import type { SyncStatus } from "@/types/sync";

export const syncStatus = () => invoke<SyncStatus>("sync_status");

export const onSyncStatus = (cb: (status: SyncStatus) => void): Promise<UnlistenFn> =>
  listen<SyncStatus>(SYNC_STATUS_EVENT, (e) => cb(e.payload));
