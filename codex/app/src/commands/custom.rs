//! Games the user adds by hand, and covers for any game. The page never sends a cover path:
//! the native dialog runs here and the chosen file never leaves Rust.
use codex_core::custom::{self, CustomFields};
use codex_core::game::Game;
use codex_core::pick::{PickKind, pick_file};
use codex_core::{cover, paths};
use serde::Serialize;
use tauri::{State, WebviewWindow};

use crate::error::CommandError;
use crate::state::AppState;
use crate::sync::SyncHandle;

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
    sync: State<'_, SyncHandle>,
    fields: CustomFields,
) -> Result<Game, CommandError> {
    let library = state.library()?;
    let out = tauri::async_runtime::spawn_blocking(move || {
        library.add_custom(&fields).map_err(CommandError::from)
    })
    .await??;
    sync.edited();
    Ok(out)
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
    sync: State<'_, SyncHandle>,
    id: i64,
    fields: CustomFields,
) -> Result<Game, CommandError> {
    let library = state.library()?;
    let out = tauri::async_runtime::spawn_blocking(move || {
        library
            .update_custom(id, &fields)
            .map_err(CommandError::from)
    })
    .await??;
    sync.edited();
    Ok(out)
}

/// Removes the library row and Codex's own copy of its cover; the game's file is never touched.
/// Each add, edit and removal schedules a sync once edits stop.
#[tauri::command]
pub async fn remove_custom_game(
    state: State<'_, AppState>,
    sync: State<'_, SyncHandle>,
    id: i64,
) -> Result<(), CommandError> {
    let library = state.library()?;
    let out = tauri::async_runtime::spawn_blocking(move || {
        if let Some(cover_path) = library.remove_custom(id)? {
            cover::discard(&paths::covers_dir()?, &cover_path);
        }
        Ok::<(), CommandError>(())
    })
    .await??;
    sync.edited();
    Ok(out)
}

/// Asks for an image and makes it the game's cover; `None` when the user cancels.
#[tauri::command]
pub async fn set_cover(
    window: WebviewWindow,
    state: State<'_, AppState>,
    id: i64,
) -> Result<Option<Game>, CommandError> {
    let library = state.library()?;
    let owner = owner(&window);
    tauri::async_runtime::spawn_blocking(move || {
        let Some(src) = pick_file(owner, PickKind::Image)? else {
            return Ok(None);
        };
        let game = cover::set(&library, id, &src, &paths::covers_dir()?)?;
        Ok(Some(game))
    })
    .await?
}

#[tauri::command]
pub async fn reset_cover(state: State<'_, AppState>, id: i64) -> Result<Game, CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        cover::reset(&library, id, &paths::covers_dir()?).map_err(CommandError::from)
    })
    .await?
}
