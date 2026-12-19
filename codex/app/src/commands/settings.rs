//! Small UI preferences kept in the library database.
use tauri::State;

use crate::error::CommandError;
use crate::state::AppState;

const ALLOWED_KEYS: [&str; 3] = ["view", "layout", "tile_level"];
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

#[cfg(test)]
mod tests {
    use super::check_key;

    #[test]
    fn check_key_accepts_the_three_keys() {
        assert!(
            ["view", "layout", "tile_level"]
                .iter()
                .all(|k| check_key(k).is_ok())
        );
    }

    #[test]
    fn check_key_rejects_unknown_and_empty() {
        assert!(check_key("other").is_err());
        assert!(check_key("").is_err());
    }
}
