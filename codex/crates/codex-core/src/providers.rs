//! The store readers Codex knows, in the order the sidebar lists them.

pub mod amazon;
pub mod battlenet;
pub mod ea;
pub mod epic;
pub mod gog;
pub mod itch;
pub mod steam;
pub mod ubisoft;
pub mod xbox;
mod xml;

use crate::provider::Provider;

/// Every store reader, Steam first.
pub fn all() -> Vec<Box<dyn Provider>> {
    vec![
        Box::new(steam::SteamProvider),
        Box::new(epic::EpicProvider::new()),
        Box::new(gog::GogProvider),
        Box::new(ubisoft::UbisoftProvider),
        Box::new(ea::EaProvider),
        Box::new(battlenet::BattlenetProvider),
        Box::new(xbox::XboxProvider),
        Box::new(amazon::AmazonProvider::new()),
        Box::new(itch::ItchProvider::new()),
    ]
}

/// The last folder name of `dir`, with either slash style and any trailing slash.
pub(crate) fn folder_name(dir: &str) -> Option<String> {
    dir.trim_end_matches(['/', '\\'])
        .rsplit(['/', '\\'])
        .next()
        .filter(|n| !n.is_empty())
        .map(str::to_owned)
}
