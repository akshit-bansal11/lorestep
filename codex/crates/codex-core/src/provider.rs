//! The seam every store reader implements.
use std::path::PathBuf;

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::platform::Platform;

pub trait Provider: Send + Sync {
    fn platform(&self) -> Platform;
    /// Local files and registry only. A store that is not installed returns `Ok(vec![])`; only a store that is there but unreadable is an `Err`.
    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError>;
    fn launch(&self, game: &Game) -> Result<(), ProviderError>;
    fn install(&self, _game: &Game) -> Result<(), ProviderError> {
        Err(ProviderError::Unsupported)
    }
    fn uninstall(&self, _game: &Game) -> Result<(), ProviderError> {
        Err(ProviderError::Unsupported)
    }
    fn watch_paths(&self) -> Vec<PathBuf> {
        Vec::new()
    }
}
