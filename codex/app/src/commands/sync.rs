//! Sync with Lorestep: the page reads the status; runs are the scheduler's.
use tauri::State;

use crate::sync::{SyncHandle, SyncStatus};

/// The current sync status; later changes arrive as `sync://status`.
#[tauri::command]
pub fn sync_status(sync: State<'_, SyncHandle>) -> SyncStatus {
    sync.status()
}
