//! Games the user adds by hand, and covers for any game. The page never sends a path to launch
//! or a cover path: the native dialog runs here and hands back a single-use nonce.
use codex_core::auth::pkce;
use codex_core::custom::{self, CustomFields, PickStore};
use codex_core::game::Game;
use codex_core::pick::{PickKind, pick_file};
use codex_core::{cover, paths};
use serde::{Deserialize, Serialize};
use tauri::{State, WebviewWindow};

use crate::error::CommandError;
use crate::state::AppState;
use crate::sync::SyncHandle;

/// Random bytes in a pick nonce.
const NONCE_BYTES: usize = 32;

/// What the page gets back from the game file dialog: a nonce standing for the file, and the
/// path only to show. Add and edit take the nonce, never a path.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedGame {
    pub nonce: String,
    pub display_path: String,
    pub title: String,
}

/// The fields of the Add and Edit dialogs. `pick` is a nonce from `pick_game_file`; empty on an
/// edit keeps the file the game already has.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomInput {
    pub title: String,
    pub pick: String,
    pub args: String,
    pub work_dir: String,
}

fn expired() -> CommandError {
    CommandError::new("pick_expired", "Choose the file again.")
}

fn fields(input: CustomInput, path: String) -> CustomFields {
    CustomFields {
        title: input.title,
        path,
        args: input.args,
        work_dir: input.work_dir,
    }
}

/// The raw handle of the window the dialog should sit over.
fn owner(window: &WebviewWindow) -> Option<isize> {
    window.hwnd().ok().map(|hwnd| hwnd.0 as isize)
}

#[tauri::command]
pub async fn pick_game_file(
    window: WebviewWindow,
    picks: State<'_, PickStore>,
) -> Result<Option<PickedGame>, CommandError> {
    let owner = owner(&window);
    let Some(path) =
        tauri::async_runtime::spawn_blocking(move || pick_file(owner, PickKind::Game)).await??
    else {
        return Ok(None);
    };
    let nonce = pkce::random_string(NONCE_BYTES)
        .map_err(|e| CommandError::new("pick_failed", e.to_string()))?;
    let picked = PickedGame {
        nonce: nonce.clone(),
        display_path: path.to_string_lossy().into_owned(),
        title: custom::suggested_title(&path),
    };
    picks.put(nonce, path);
    Ok(Some(picked))
}

#[tauri::command]
pub async fn add_custom_game(
    state: State<'_, AppState>,
    sync: State<'_, SyncHandle>,
    picks: State<'_, PickStore>,
    input: CustomInput,
) -> Result<Game, CommandError> {
    let library = state.library()?;
    let path = picks.take(&input.pick).ok_or_else(expired)?;
    let fields = fields(input, path.to_string_lossy().into_owned());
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
    picks: State<'_, PickStore>,
    id: i64,
    input: CustomInput,
) -> Result<Game, CommandError> {
    let library = state.library()?;
    let picked = if input.pick.is_empty() {
        None
    } else {
        Some(picks.take(&input.pick).ok_or_else(expired)?)
    };
    let out = tauri::async_runtime::spawn_blocking(move || {
        let path = match picked {
            Some(path) => path.to_string_lossy().into_owned(),
            None => library.custom_fields(id)?.path,
        };
        library
            .update_custom(id, &fields(input, path))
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
    tauri::async_runtime::spawn_blocking(move || {
        if let Some(cover_path) = library.remove_custom(id)? {
            cover::discard(&paths::covers_dir()?, &cover_path);
        }
        Ok::<(), CommandError>(())
    })
    .await??;
    sync.edited();
    Ok(())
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
