//! Folder commands: each mutates, then returns the full folder snapshot.
use codex_core::error::CoreError;
use codex_core::folder::FoldersSnapshot;
use codex_core::library::Library;
use tauri::State;

use crate::error::CommandError;
use crate::state::AppState;

/// Runs `op` then reads the snapshot, on the blocking pool.
async fn mutate(
    state: &State<'_, AppState>,
    op: impl FnOnce(&Library) -> Result<(), CoreError> + Send + 'static,
) -> Result<FoldersSnapshot, CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        op(&library)?;
        library.folders().map_err(CommandError::from)
    })
    .await?
}

#[tauri::command]
pub async fn get_folders(state: State<'_, AppState>) -> Result<FoldersSnapshot, CommandError> {
    mutate(&state, |_| Ok(())).await
}

#[tauri::command]
pub async fn create_folder(
    state: State<'_, AppState>,
    parent_id: Option<i64>,
    name: String,
    game_id: Option<i64>,
) -> Result<FoldersSnapshot, CommandError> {
    mutate(&state, move |l| {
        l.create_folder(parent_id, &name, game_id).map(|_| ())
    })
    .await
}

#[tauri::command]
pub async fn rename_folder(
    state: State<'_, AppState>,
    id: i64,
    name: String,
) -> Result<FoldersSnapshot, CommandError> {
    mutate(&state, move |l| l.rename_folder(id, &name)).await
}

#[tauri::command]
pub async fn move_folder(
    state: State<'_, AppState>,
    id: i64,
    parent_id: Option<i64>,
) -> Result<FoldersSnapshot, CommandError> {
    mutate(&state, move |l| l.move_folder(id, parent_id)).await
}

#[tauri::command]
pub async fn delete_folder(
    state: State<'_, AppState>,
    id: i64,
) -> Result<FoldersSnapshot, CommandError> {
    mutate(&state, move |l| l.delete_folder(id)).await
}

#[tauri::command]
pub async fn set_folder_membership(
    state: State<'_, AppState>,
    folder_id: i64,
    game_id: i64,
    member: bool,
) -> Result<FoldersSnapshot, CommandError> {
    mutate(&state, move |l| {
        l.set_folder_membership(folder_id, game_id, member)
    })
    .await
}
