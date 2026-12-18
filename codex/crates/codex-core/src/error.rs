//! Errors `codex-core` returns.
use std::io;
use std::path::PathBuf;

use crate::launch::LaunchError;

#[derive(Debug, thiserror::Error)]
pub enum CoreError {
    #[error("the library database failed: {0}")]
    Db(#[from] rusqlite::Error),
    #[error("could not use {path}: {source}")]
    Io { path: PathBuf, source: io::Error },
    #[error("the library was written by a newer Codex (schema {0})")]
    DbTooNew(i64),
    #[error("LOCALAPPDATA is not set")]
    NoDataDir,
    #[error(transparent)]
    User(#[from] UserError),
}

/// A failure the user can fix; `Display` is safe to show and `code` is stable for the UI.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum UserError {
    #[error("That game is no longer in the library.")]
    GameNotFound,
    #[error("A rating is from 1 (half a star) to 10 (five stars).")]
    RatingOutOfRange,
}

impl UserError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::GameNotFound => "game_not_found",
            Self::RatingOutOfRange => "rating_out_of_range",
        }
    }
}

/// A store reader's failure; one store failing never stops the others.
#[derive(Debug, thiserror::Error)]
pub enum ProviderError {
    #[error("could not read {path}: {source}")]
    Io { path: PathBuf, source: io::Error },
    #[error("could not read the registry key {key}: {source}")]
    Registry { key: String, source: io::Error },
    #[error("{what} is not valid: {detail}")]
    Parse { what: String, detail: String },
    #[error("{0} cannot be started from Codex")]
    NotLaunchable(String),
    #[error(transparent)]
    Launch(#[from] LaunchError),
    #[error("this store action is not available yet")]
    Unsupported,
}
