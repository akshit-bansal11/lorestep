//! Battle.net installs, read from each game's Add/Remove Programs entry.
//! The launcher's own `product.db` is protobuf and would need a new crate.
use std::path::PathBuf;

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::Provider;
use crate::registry::{self, Hive};

const UNINSTALL_KEYS: [&str; 2] = [
    r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall",
    r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
];
const PUBLISHER: &str = "Blizzard Entertainment";

/// Add/Remove Programs name -> the code `battlenet://<code>` launches. A Blizzard game not listed here is not shown.
const GAME_CODES: [(&str, &str); 10] = [
    ("World of Warcraft", "WoW"),
    ("Diablo III", "D3"),
    ("Diablo IV", "Fen"),
    ("Diablo II: Resurrected", "OSI"),
    ("StarCraft II", "S2"),
    ("StarCraft", "S1"),
    ("Hearthstone", "WTCG"),
    ("Heroes of the Storm", "Hero"),
    ("Overwatch", "Pro"),
    ("Warcraft III: Reforged", "W3"),
];

pub struct BattlenetProvider;

fn code_for(display_name: &str) -> Option<&'static str> {
    GAME_CODES
        .iter()
        .find(|(name, _)| *name == display_name.trim())
        .map(|(_, code)| *code)
}

/// `None` for another publisher, an unknown title or an entry without an install folder.
fn build_game(publisher: &str, display_name: &str, install_location: &str) -> Option<FoundGame> {
    let install_dir = install_location.trim();
    if publisher.trim() != PUBLISHER || install_dir.is_empty() {
        return None;
    }
    Some(FoundGame {
        platform: Platform::Battlenet,
        platform_id: code_for(display_name)?.to_owned(),
        title: display_name.trim().to_owned(),
        install_dir: PathBuf::from(install_dir),
        exe: None,
        launch_args: None,
        work_dir: None,
        size_bytes: None,
    })
}

fn launch_uri(platform_id: &str) -> Option<String> {
    GAME_CODES
        .iter()
        .any(|(_, code)| *code == platform_id)
        .then(|| format!("battlenet://{platform_id}"))
}

impl Provider for BattlenetProvider {
    fn platform(&self) -> Platform {
        Platform::Battlenet
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        let mut found: Vec<FoundGame> = Vec::new();
        for root in UNINSTALL_KEYS {
            let names = registry::subkey_names(Hive::LocalMachine, root)
                .map_err(|e| ProviderError::registry(root, e))?;
            for name in names {
                let key = format!(r"{root}\{name}");
                let read = |value: &str| {
                    registry::read_string(Hive::LocalMachine, &key, value)
                        .map(Option::unwrap_or_default)
                        .map_err(|e| ProviderError::registry(&key, e))
                };
                if read("Publisher")?.trim() != PUBLISHER {
                    continue;
                }
                let game = build_game(PUBLISHER, &read("DisplayName")?, &read("InstallLocation")?);
                if let Some(game) = game
                    && !found.iter().any(|f| f.platform_id == game.platform_id)
                {
                    found.push(game);
                }
            }
        }
        Ok(found)
    }

    fn launch(&self, game: &Game) -> Result<(), ProviderError> {
        let uri = launch_uri(&game.platform_id)
            .ok_or_else(|| ProviderError::NotLaunchable(game.title.clone()))?;
        launch::open_uri(&uri)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DIR: &str = r"C:\Fixture\Battle.net\Fixture Hero";

    #[test]
    fn known_blizzard_game_is_listed_with_its_code() {
        let g = build_game(PUBLISHER, "Hearthstone", DIR).unwrap();
        assert_eq!(g.platform_id, "WTCG");
        assert_eq!(g.title, "Hearthstone");
        assert_eq!(g.install_dir, PathBuf::from(DIR));
    }

    #[test]
    fn other_publisher_is_skipped() {
        assert_eq!(build_game("Fixture Studio", "Hearthstone", DIR), None);
    }

    #[test]
    fn unknown_title_is_skipped() {
        assert_eq!(build_game(PUBLISHER, "Battle.net", DIR), None);
    }

    #[test]
    fn entry_without_install_location_is_skipped() {
        assert_eq!(build_game(PUBLISHER, "Hearthstone", " "), None);
    }

    #[test]
    fn launch_uri_only_for_known_codes() {
        assert_eq!(launch_uri("D3").as_deref(), Some("battlenet://D3"));
        assert_eq!(launch_uri("D3/../x"), None);
    }
}
