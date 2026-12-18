//! Per-game user data: rating and hidden. Each change schedules a sync once edits stop.
use codex_core::game::Game;
use tauri::State;

use crate::error::CommandError;
use crate::state::AppState;
use crate::sync::SyncHandle;

#[tauri::command]
pub async fn set_rating(
    state: State<'_, AppState>,
    sync: State<'_, SyncHandle>,
    id: i64,
    rating: Option<i64>,
) -> Result<Game, CommandError> {
    let library = state.library()?;
    let game = tauri::async_runtime::spawn_blocking(move || {
        library.set_rating(id, rating).map_err(CommandError::from)
    })
    .await??;
    sync.edited();
    Ok(game)
}

#[tauri::command]
pub async fn set_hidden(
    state: State<'_, AppState>,
    sync: State<'_, SyncHandle>,
    id: i64,
    hidden: bool,
) -> Result<Game, CommandError> {
    let library = state.library()?;
    let game = tauri::async_runtime::spawn_blocking(move || {
        library.set_hidden(id, hidden).map_err(CommandError::from)
    })
    .await??;
    sync.edited();
    Ok(game)
}
