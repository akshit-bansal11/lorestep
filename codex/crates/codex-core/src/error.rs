//! Errors `codex-core` returns.
use std::io;
use std::path::PathBuf;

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
}
