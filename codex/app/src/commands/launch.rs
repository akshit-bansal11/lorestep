//! Starting a game by its row id; the page never sends a path or URI.
use tauri::State;

use crate::error::CommandError;
use crate::state::{AppState, provider_for};

#[tauri::command]
pub async fn launch_game(state: State<'_, AppState>, id: i64) -> Result<(), CommandError> {
    let library = state.library()?;
    let providers = std::sync::Arc::clone(&state.providers);
    tauri::async_runtime::spawn_blocking(move || {
        let game = library.game(id)?.ok_or_else(|| {
            CommandError::new("not_found", "That game is no longer in the library.")
        })?;
        if game.install_dir.is_none() {
            return Err(CommandError::new(
                "not_installed",
                format!("{} is not installed.", game.title),
            ));
        }
        provider_for(&providers, &game)?.launch(&game)?;
        Ok(())
    })
    .await?
}
