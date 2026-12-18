//! "Will it run?": this PC against a game's published requirements.
use std::path::PathBuf;

use codex_core::hardware::{self, Hardware};
use codex_core::requirements::{self, NoRequirements, RequirementsSource, RunCheck};
use tauri::State;

use crate::error::CommandError;
use crate::state::AppState;

#[tauri::command]
pub async fn run_check(state: State<'_, AppState>, id: i64) -> Result<RunCheck, CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        let game = library.game(id)?.ok_or_else(|| {
            CommandError::new("not_found", "That game is no longer in the library.")
        })?;
        // M5 replaces this with the game-info cache.
        let Some(text) = NoRequirements.requirements(id) else {
            return Ok(RunCheck::NeedsInfo);
        };
        // An uninstalled game will go on the system drive unless the user picks another.
        let drive = game.install_dir.as_deref().map_or_else(
            || {
                PathBuf::from(format!(
                    "{}\\",
                    std::env::var("SystemDrive").unwrap_or_else(|_| "C:".to_owned())
                ))
            },
            PathBuf::from,
        );
        let hardware = Hardware {
            free_disk_mb: hardware::free_disk_mb(&drive),
            ..hardware::probe().clone()
        };
        Ok(requirements::evaluate(
            hardware,
            game.install_dir.is_some(),
            &text,
        ))
    })
    .await?
}
