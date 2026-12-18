//! The store readers Codex knows, in the order the sidebar lists them.

pub mod epic;
pub mod gog;
pub mod steam;

use crate::provider::Provider;

/// Every store reader, Steam first.
pub fn all() -> Vec<Box<dyn Provider>> {
    vec![
        Box::new(steam::SteamProvider),
        Box::new(epic::EpicProvider::new()),
        Box::new(gog::GogProvider),
    ]
}
