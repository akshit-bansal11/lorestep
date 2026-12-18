//! Where Codex keeps its files. Nothing here creates a directory.
use std::path::PathBuf;

use crate::error::CoreError;

/// `%LOCALAPPDATA%\Lorestep Codex`.
pub fn data_dir() -> Result<PathBuf, CoreError> {
    std::env::var_os("LOCALAPPDATA")
        .map(|base| PathBuf::from(base).join(crate::APP_NAME))
        .ok_or(CoreError::NoDataDir)
}

/// `%LOCALAPPDATA%\Lorestep Codex\library.db`.
pub fn library_db_path() -> Result<PathBuf, CoreError> {
    data_dir().map(|dir| dir.join("library.db"))
}

/// `%LOCALAPPDATA%\Lorestep Codex\covers`: the user's own cover images, one file per game.
pub fn covers_dir() -> Result<PathBuf, CoreError> {
    data_dir().map(|dir| dir.join("covers"))
}
