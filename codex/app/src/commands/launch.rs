//! Starting a game by its row id; the page never sends a path or URI.
use codex_core::sessions::Launched;
use tauri::State;

use crate::error::CommandError;
use crate::state::{AppState, provider_for};

#[tauri::command]
pub async fn launch_game(state: State<'_, AppState>, id: i64) -> Result<(), CommandError> {
    let library = state.library()?;
    let providers = std::sync::Arc::clone(&state.providers);
    let sessions = state.sessions.get().cloned();
    tauri::async_runtime::spawn_blocking(move || {
        let game = library.game(id)?.ok_or_else(|| {
            CommandError::new("not_found", "That game is no longer in the library.")
        })?;
        let Some(install_dir) = game.install_dir.clone() else {
            return Err(CommandError::new(
                "not_installed",
                format!("{} is not installed.", game.title),
            ));
        };
        provider_for(&providers, &game)?.launch(&game)?;
        if let Some(sessions) = sessions {
            // The tracker thread only stops with the app, so a failed send loses nothing to report.
            let _ = sessions.send(Launched {
                game_id: game.id,
                install_dir,
            });
        }
        Ok(())
    })
    .await?
}
