//! The error the page receives: a stable code and a message safe to show.
use codex_core::error::{CoreError, ProviderError};
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct CommandError {
    pub code: &'static str,
    pub message: String,
}

impl CommandError {
    pub fn new(code: &'static str, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

impl From<CoreError> for CommandError {
    fn from(e: CoreError) -> Self {
        match e {
            CoreError::User(u) => Self::new(u.code(), u.to_string()),
            dialog @ CoreError::Dialog(_) => Self::new("dialog_failed", dialog.to_string()),
            other => Self::new("library_error", other.to_string()),
        }
    }
}

impl From<ProviderError> for CommandError {
    fn from(e: ProviderError) -> Self {
        Self::new("launch_failed", e.to_string())
    }
}

/// A blocking task that panicked or was cancelled.
impl From<tauri::Error> for CommandError {
    fn from(e: tauri::Error) -> Self {
        Self::new("task_failed", e.to_string())
    }
}
