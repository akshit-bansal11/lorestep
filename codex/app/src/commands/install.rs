//! Install and uninstall hand-offs by row id: the store's own client does the work, and Codex
//! never downloads or deletes a game's files itself.
use std::sync::Arc;

use codex_core::error::{CoreError, UserError};
use codex_core::provider::Handoff;
use tauri::State;

use crate::error::CommandError;
use crate::state::{AppState, provider_for};

#[tauri::command]
pub async fn install_game(state: State<'_, AppState>, id: i64) -> Result<Handoff, CommandError> {
    hand_off(&state, id, false).await
}

/// The page asks the user to confirm first; this only hands the game to the store.
#[tauri::command]
pub async fn uninstall_game(state: State<'_, AppState>, id: i64) -> Result<Handoff, CommandError> {
    hand_off(&state, id, true).await
}

async fn hand_off(state: &AppState, id: i64, uninstall: bool) -> Result<Handoff, CommandError> {
    let library = state.library()?;
    let providers = Arc::clone(&state.providers);
    tauri::async_runtime::spawn_blocking(move || {
        let game = library
            .game(id)?
            .ok_or(CoreError::User(UserError::GameNotFound))?;
        match (uninstall, game.install_dir.is_some()) {
            (true, false) => {
                return Err(CommandError::new(
                    "not_installed",
                    format!("{} is not installed.", game.title),
                ));
            }
            (false, true) => {
                return Err(CommandError::new(
                    "already_installed",
                    format!("{} is already installed.", game.title),
                ));
            }
            _ => {}
        }
        let provider = provider_for(&providers, &game)?;
        let result = if uninstall {
            provider.uninstall(&game)
        } else {
            provider.install(&game)
        };
        result.map_err(|e| CommandError::new("handoff_failed", e.to_string()))
    })
    .await?
}
