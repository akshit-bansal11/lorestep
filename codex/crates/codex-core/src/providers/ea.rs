//! EA app installs: one `EA Games\<title>` registry key per game, with the offer id in `__Installer\installerdata.xml`.
use std::path::{Path, PathBuf};

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::Provider;
use crate::providers::xml::xml_text;
use crate::registry::{self, Hive};

const GAMES_KEY: &str = r"SOFTWARE\WOW6432Node\EA Games";

pub struct EaProvider;

/// `None` without an install folder or a numeric content id (EA offer ids are numbers; that keeps the launch URI clean).
/// The first `contentID` is the base game.
fn build_game(title: &str, install_dir: &str, installer_xml: Option<&str>) -> Option<FoundGame> {
    let install_dir = install_dir.trim();
    let id = xml_text(installer_xml?, "contentID")?;
    if title.is_empty() || install_dir.is_empty() || !is_offer_id(id) {
        return None;
    }
    Some(FoundGame {
        platform: Platform::Ea,
        platform_id: id.to_owned(),
        title: title.to_owned(),
        install_dir: PathBuf::from(install_dir),
        exe: None,
        launch_args: None,
        work_dir: None,
        size_bytes: None,
    })
}

fn is_offer_id(id: &str) -> bool {
    !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit())
}

fn launch_uri(platform_id: &str) -> Option<String> {
    is_offer_id(platform_id).then(|| format!("origin2://game/launch?offerIds={platform_id}"))
}

impl Provider for EaProvider {
    fn platform(&self) -> Platform {
        Platform::Ea
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        let titles = registry::subkey_names(Hive::LocalMachine, GAMES_KEY)
            .map_err(|e| ProviderError::registry(GAMES_KEY, e))?;
        let mut found = Vec::new();
        for title in titles {
            let key = format!(r"{GAMES_KEY}\{title}");
            let dir = registry::read_string(Hive::LocalMachine, &key, "Install Dir")
                .map_err(|e| ProviderError::registry(&key, e))?
                .unwrap_or_default();
            let xml = std::fs::read_to_string(
                Path::new(dir.trim())
                    .join("__Installer")
                    .join("installerdata.xml"),
            )
            .ok();
            found.extend(build_game(&title, &dir, xml.as_deref()));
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

    const XML: &str = include_str!("../../tests/fixtures/ea/installerdata.xml");
    const DIR: &str = r"C:\Fixture\EA Games\Fixture Arena\";

    #[test]
    fn first_content_id_is_the_game_id() {
        let g = build_game("Fixture Arena", DIR, Some(XML)).unwrap();
        assert_eq!(g.platform_id, "9000101");
        assert_eq!(g.title, "Fixture Arena");
        assert_eq!(g.install_dir, PathBuf::from(DIR));
    }

    #[test]
    fn missing_installer_data_is_skipped() {
        assert_eq!(build_game("Fixture Arena", DIR, None), None);
    }

    #[test]
    fn empty_install_dir_is_skipped() {
        assert_eq!(build_game("Fixture Arena", "", Some(XML)), None);
    }

    #[test]
    fn non_numeric_content_id_is_skipped() {
        let xml = "<contentIDs><contentID>a&b</contentID></contentIDs>";
        assert_eq!(build_game("Fixture Arena", DIR, Some(xml)), None);
    }

    #[test]
    fn launch_uri_carries_the_offer_id() {
        assert_eq!(
            launch_uri("9000101").as_deref(),
            Some("origin2://game/launch?offerIds=9000101")
        );
        assert_eq!(launch_uri("1&x=2"), None);
    }
}
