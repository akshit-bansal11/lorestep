//! What every command shares.
use std::sync::atomic::AtomicBool;
use std::sync::mpsc::Sender;
use std::sync::{Arc, OnceLock};

use codex_core::game::Game;
use codex_core::library::Library;
use codex_core::provider::Provider;
use codex_core::sessions::Launched;

use crate::error::CommandError;

pub struct AppState {
    /// `Err(message)` when the database cannot be opened.
    pub library: Result<Arc<Library>, String>,
    pub providers: Arc<Vec<Box<dyn Provider>>>,
    pub scanning: Arc<AtomicBool>,
    /// The play-session tracker; set once at start-up, and never when the library failed to open.
    pub sessions: OnceLock<Sender<Launched>>,
}

impl AppState {
    pub fn library(&self) -> Result<Arc<Library>, CommandError> {
        match &self.library {
            Ok(library) => Ok(Arc::clone(library)),
            Err(message) => Err(CommandError::new("library_unavailable", message.clone())),
        }
    }
}

/// The reader for `game`'s store.
pub fn provider_for<'a>(
    providers: &'a [Box<dyn Provider>],
    game: &Game,
) -> Result<&'a dyn Provider, CommandError> {
    providers
        .iter()
        .find(|p| p.platform() == game.platform)
        .map(Box::as_ref)
        .ok_or_else(|| CommandError::new("launch_failed", "No reader for that store."))
}
