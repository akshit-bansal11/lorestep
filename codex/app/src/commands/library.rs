//! Reading and rescanning the library.
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use codex_core::game::Game;
use codex_core::scan::scan_all;
use tauri::{AppHandle, Emitter, State};

use crate::error::CommandError;
use crate::state::AppState;

/// Clears the scanning flag when dropped, even if the scan panics.
struct ScanGuard(Arc<AtomicBool>);

impl Drop for ScanGuard {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

#[tauri::command]
pub async fn get_library(state: State<'_, AppState>) -> Result<Vec<Game>, CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || library.games().map_err(CommandError::from))
        .await?
}

#[tauri::command]
pub async fn rescan(app: AppHandle, state: State<'_, AppState>) -> Result<(), CommandError> {
    if state.scanning.swap(true, Ordering::SeqCst) {
        return Ok(());
    }
    let guard = ScanGuard(Arc::clone(&state.scanning));
    let library = state.library()?;
    let providers = Arc::clone(&state.providers);
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        let outcome = scan_all(&providers, &library)?;
        if outcome.changed {
            app.emit("library://changed", library.games()?)?;
        }
        app.emit("library://stores", &outcome.stores)?;
        Ok(())
    })
    .await?
}
