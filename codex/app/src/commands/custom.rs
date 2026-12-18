//! Games the user adds by hand. The page never sends a path it did not get from the native dialog
//! here, and every path is checked again in `codex-core` before it is stored or launched.
use codex_core::custom::{self, CustomFields};
use codex_core::game::Game;
use codex_core::pick::{PickKind, pick_file};
use serde::Serialize;
use tauri::{State, WebviewWindow};

use crate::error::CommandError;
use crate::state::AppState;

/// What the page gets back from the game file dialog.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedGame {
    pub path: String,
    pub title: String,
}

/// The raw handle of the window the dialog should sit over.
fn owner(window: &WebviewWindow) -> Option<isize> {
    window.hwnd().ok().map(|hwnd| hwnd.0 as isize)
}

#[tauri::command]
pub async fn pick_game_file(window: WebviewWindow) -> Result<Option<PickedGame>, CommandError> {
    let owner = owner(&window);
    tauri::async_runtime::spawn_blocking(move || {
        let picked = pick_file(owner, PickKind::Game)?;
        Ok(picked.map(|path| PickedGame {
            title: custom::suggested_title(&path),
            path: path.to_string_lossy().into_owned(),
        }))
    })
    .await?
}

#[tauri::command]
pub async fn add_custom_game(
    state: State<'_, AppState>,
    fields: CustomFields,
) -> Result<Game, CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        library.add_custom(&fields).map_err(CommandError::from)
    })
    .await?
}

#[tauri::command]
pub async fn get_custom_game(
    state: State<'_, AppState>,
    id: i64,
) -> Result<CustomFields, CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        library.custom_fields(id).map_err(CommandError::from)
    })
    .await?
}

#[tauri::command]
pub async fn update_custom_game(
    state: State<'_, AppState>,
    id: i64,
    fields: CustomFields,
) -> Result<Game, CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        library
            .update_custom(id, &fields)
            .map_err(CommandError::from)
    })
    .await?
}

/// Removes the library row; the game's file is never touched.
#[tauri::command]
pub async fn remove_custom_game(state: State<'_, AppState>, id: i64) -> Result<(), CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        library.remove_custom(id).map_err(CommandError::from)
    })
    .await?
}
