//! The seam every store reader implements.
use std::path::PathBuf;

use serde::Serialize;

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::platform::Platform;

/// What an install or uninstall hand-off opened; the store's own client does the work.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Handoff {
    /// The store's own install or uninstall dialog, or the game's official uninstaller.
    Dialog,
    /// The store has no link for this action, so its library opened instead.
    Library,
}

pub trait Provider: Send + Sync {
    fn platform(&self) -> Platform;
    /// Local files and registry only. A store that is not installed returns `Ok(vec![])`; only a store that is there but unreadable is an `Err`.
    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError>;
    fn launch(&self, game: &Game) -> Result<(), ProviderError>;
    /// Hands a not-installed game to the store's own install dialog. Never downloads anything itself.
    fn install(&self, _game: &Game) -> Result<Handoff, ProviderError> {
        Err(ProviderError::Unsupported)
    }
    /// Hands an installed game to the store's own uninstaller. Never deletes files itself.
    fn uninstall(&self, _game: &Game) -> Result<Handoff, ProviderError> {
        Err(ProviderError::Unsupported)
    }
    /// Folders whose direct files hold the store's manifests; the watcher rescans when they change.
    fn watch_paths(&self) -> Vec<PathBuf> {
        Vec::new()
    }
    /// `HKEY_LOCAL_MACHINE` keys whose subkeys list installed games; the watcher rescans when that list changes.
    fn watch_keys(&self) -> Vec<&'static str> {
        Vec::new()
    }
}
