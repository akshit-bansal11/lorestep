//! Reading and rescanning the library.
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use codex_core::game::Game;
use codex_core::library::Library;
use codex_core::provider::Provider;
use codex_core::scan::scan_all;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::error::CommandError;
use crate::state::AppState;
use crate::sync::SyncHandle;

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
        scan_and_emit(&app, &library, &providers)
    })
    .await?
}

/// Pushes the whole library when anything changed, and every store's status.
fn scan_and_emit(
    app: &AppHandle,
    library: &Library,
    providers: &[Box<dyn Provider>],
) -> Result<(), CommandError> {
    let outcome = scan_all(providers, library)?;
    if outcome.changed {
        if let Some(sync) = app.try_state::<SyncHandle>() {
            sync.request_now();
        }
        app.emit("library://changed", library.games()?)?;
    }
    app.emit("library://stores", &outcome.stores)?;
    Ok(())
}

/// The watcher's rescan, on its own thread. Waits out a scan the page started (under a second),
/// then scans, so a change that landed during that scan is still picked up.
pub fn rescan_on_change(app: &AppHandle) {
    let state = app.state::<AppState>();
    while state.scanning.swap(true, Ordering::SeqCst) {
        thread::sleep(Duration::from_millis(250));
    }
    let _guard = ScanGuard(Arc::clone(&state.scanning));
    if let Ok(library) = state.library() {
        // A failed background scan only leaves the last list showing; the next change retries.
        let _ = scan_and_emit(app, &library, &state.providers);
    }
}

/// Pushes the whole library to the page, after a play session opened or closed.
pub fn push_games(app: &AppHandle) {
    let state = app.state::<AppState>();
    if let Ok(games) = state
        .library()
        .and_then(|l| l.games().map_err(CommandError::from))
    {
        // The page only misses a playtime refresh if this fails; the next change sends it again.
        let _ = app.emit("library://changed", games);
    }
}
