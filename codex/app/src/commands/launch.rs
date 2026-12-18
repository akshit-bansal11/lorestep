//! Starting a game by its row id; the page never sends a path or URI.
use codex_core::custom::CustomProvider;
use codex_core::platform::Platform;
use codex_core::provider::Provider;
use tauri::State;

use crate::error::CommandError;
use crate::state::AppState;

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
        // Hand-added games have no store reader; `providers` lists only the stores that scan.
        if game.platform == Platform::Custom {
            CustomProvider.launch(&game)?;
            return Ok(());
        }
        let provider = providers
            .iter()
            .find(|p| p.platform() == game.platform)
            .ok_or_else(|| CommandError::new("launch_failed", "No reader for that store."))?;
        provider.launch(&game)?;
        Ok(())
    })
    .await?
}
