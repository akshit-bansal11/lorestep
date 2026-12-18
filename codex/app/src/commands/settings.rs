//! Small UI preferences kept in the library database.
use tauri::State;

use crate::error::CommandError;
use crate::state::AppState;

const ALLOWED_KEYS: [&str; 1] = ["view"];
const MAX_VALUE_BYTES: usize = 64;

fn check_key(key: &str) -> Result<(), CommandError> {
    if ALLOWED_KEYS.contains(&key) {
        Ok(())
    } else {
        Err(CommandError::new("invalid_setting", "Unknown setting."))
    }
}

#[tauri::command]
pub async fn get_setting(
    state: State<'_, AppState>,
    key: String,
) -> Result<Option<String>, CommandError> {
    check_key(&key)?;
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || library.setting(&key).map_err(CommandError::from))
        .await?
}

#[tauri::command]
pub async fn set_setting(
    state: State<'_, AppState>,
    key: String,
    value: String,
) -> Result<(), CommandError> {
    check_key(&key)?;
    if value.len() > MAX_VALUE_BYTES {
        return Err(CommandError::new(
            "invalid_setting",
            "That value is too long.",
        ));
    }
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        library
            .set_setting(&key, &value)
            .map_err(CommandError::from)
    })
    .await?
}
