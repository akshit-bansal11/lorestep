//! What every command shares.
use std::sync::Arc;
use std::sync::atomic::AtomicBool;

use codex_core::library::Library;
use codex_core::provider::Provider;

use crate::error::CommandError;

pub struct AppState {
    /// `Err(message)` when the database cannot be opened.
    pub library: Result<Arc<Library>, String>,
    pub providers: Arc<Vec<Box<dyn Provider>>>,
    pub scanning: Arc<AtomicBool>,
}

impl AppState {
    pub fn library(&self) -> Result<Arc<Library>, CommandError> {
        match &self.library {
            Ok(library) => Ok(Arc::clone(library)),
            Err(message) => Err(CommandError::new("library_unavailable", message.clone())),
        }
    }
}
