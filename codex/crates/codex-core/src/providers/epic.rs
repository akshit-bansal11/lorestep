//! Epic Games Launcher reader: one `.item` JSON manifest per installed game.
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use serde::Deserialize;

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::{Handoff, Provider};

/// Epic has no uninstall link (only `launch` and `install` actions are known), so uninstall opens
/// the launcher's library, where the user picks Uninstall from the game's menu.
const LIBRARY_URI: &str = "com.epicgames.launcher://store/library";

pub struct EpicProvider {
    manifests_dir: PathBuf,
}

impl EpicProvider {
    /// Reads `%PROGRAMDATA%\Epic\EpicGamesLauncher\Data\Manifests`.
    pub fn new() -> Self {
        Self::with_dir(manifests_dir())
    }

    pub fn with_dir(manifests_dir: PathBuf) -> Self {
        Self { manifests_dir }
    }
}

impl Default for EpicProvider {
    fn default() -> Self {
        Self::new()
    }
}

impl Provider for EpicProvider {
    fn platform(&self) -> Platform {
        Platform::Epic
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        scan_manifests(&self.manifests_dir)
    }

    fn launch(&self, game: &Game) -> Result<(), ProviderError> {
        open_apps_uri(game, "action=launch&silent=true")
    }

    fn install(&self, game: &Game) -> Result<Handoff, ProviderError> {
        open_apps_uri(game, "action=install").map(|()| Handoff::Dialog)
    }

    fn uninstall(&self, _game: &Game) -> Result<Handoff, ProviderError> {
        launch::open_uri(LIBRARY_URI)?;
        Ok(Handoff::Library)
    }

    fn watch_paths(&self) -> Vec<PathBuf> {
        vec![self.manifests_dir.clone()]
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "PascalCase")]
struct Item {
    display_name: String,
    app_name: String,
    catalog_namespace: String,
    catalog_item_id: String,
    install_location: String,
    #[serde(default)]
    main_game_app_name: Option<String>,
    #[serde(default, rename = "bIsIncompleteInstall")]
    is_incomplete: bool,
    #[serde(default)]
    app_categories: Vec<String>,
}

fn manifests_dir() -> PathBuf {
    let base = std::env::var_os("PROGRAMDATA").unwrap_or_else(|| "C:\\ProgramData".into());
    PathBuf::from(base).join(r"Epic\EpicGamesLauncher\Data\Manifests")
}

/// The id ends up in a URI, so each part is restricted to `[A-Za-z0-9._-]+`.
fn valid_part(part: &str) -> bool {
    !part.is_empty()
        && part
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'))
}

/// The Epic platform id, `namespace:item:app`; `None` when a part is not `[A-Za-z0-9._-]+`.
/// Installed and owned Epic games both build their id here, so their rows merge.
pub(crate) fn platform_id(namespace: &str, item: &str, app: &str) -> Option<String> {
    [namespace, item, app]
        .into_iter()
        .all(valid_part)
        .then(|| format!("{namespace}:{item}:{app}"))
}

/// `None` means DLC, incomplete, not a game, or malformed.
fn parse_item(json: &str) -> Option<FoundGame> {
    let item: Item = serde_json::from_str(json).ok()?;
    let is_dlc = item
        .main_game_app_name
        .as_deref()
        .is_some_and(|main| !main.is_empty() && main != item.app_name);
    let is_game = item
        .app_categories
        .iter()
        .any(|c| c.eq_ignore_ascii_case("games"));
    if is_dlc || item.is_incomplete || !is_game || item.display_name.is_empty() {
        return None;
    }
    Some(FoundGame {
        platform: Platform::Epic,
        platform_id: platform_id(
            &item.catalog_namespace,
            &item.catalog_item_id,
            &item.app_name,
        )?,
        title: item.display_name,
        install_dir: PathBuf::from(item.install_location),
        exe: None,
        launch_args: None,
        work_dir: None,
        size_bytes: None,
    })
}

fn scan_manifests(dir: &Path) -> Result<Vec<FoundGame>, ProviderError> {
    let entries = match std::fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
        Err(source) => {
            return Err(ProviderError::Io {
                path: dir.to_path_buf(),
                source,
            });
        }
    };
    Ok(entries
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| path.extension().is_some_and(|e| e == "item"))
        .filter_map(|path| std::fs::read_to_string(path).ok())
        .filter_map(|json| parse_item(&json))
        .collect())
}

/// `com.epicgames.launcher://apps/<ns>%3A<item>%3A<app>?<query>`; `None` unless the id has three valid parts.
fn apps_uri(platform_id: &str, query: &str) -> Option<String> {
    let parts: Vec<&str> = platform_id.split(':').collect();
    let [ns, item, app] = parts.as_slice() else {
        return None;
    };
    [ns, item, app]
        .into_iter()
        .all(|p| valid_part(p))
        .then(|| format!("com.epicgames.launcher://apps/{ns}%3A{item}%3A{app}?{query}"))
}

fn open_apps_uri(game: &Game, query: &str) -> Result<(), ProviderError> {
    let uri = apps_uri(&game.platform_id, query)
        .ok_or_else(|| ProviderError::NotLaunchable(game.title.clone()))?;
    Ok(launch::open_uri(&uri)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    const GAME: &str = include_str!("../../tests/fixtures/epic/FixtureGame.item");
    const DLC: &str = include_str!("../../tests/fixtures/epic/FixtureDlc.item");
    const INCOMPLETE: &str = include_str!("../../tests/fixtures/epic/FixtureIncomplete.item");
    const TOOL: &str = include_str!("../../tests/fixtures/epic/FixtureTool.item");
    const ID: &str = "fixturens:item00000000000000000000000000001:FixtureRacerApp";

    fn game_with_app_name(app_name: &str) -> String {
        GAME.replace("FixtureRacerApp", app_name)
    }

    #[test]
    fn game_parses_with_composite_id() {
        let found = parse_item(GAME);

        assert_eq!(found.as_ref().map(|g| g.platform_id.as_str()), Some(ID));
        assert_eq!(found.map(|g| g.title), Some("Fixture Racer".to_string()));
    }

    #[test]
    fn game_has_install_dir_and_no_exe_or_size() {
        let found = parse_item(GAME).expect("fixture game parses");

        assert_eq!(
            found.install_dir,
            PathBuf::from(r"C:\Fixture\Epic\Fixture Racer")
        );
        assert_eq!((found.exe, found.size_bytes), (None, None));
    }

    #[test]
    fn dlc_is_skipped() {
        assert_eq!(parse_item(DLC), None);
    }

    #[test]
    fn incomplete_install_is_skipped() {
        assert_eq!(parse_item(INCOMPLETE), None);
    }

    #[test]
    fn non_game_is_skipped() {
        assert_eq!(parse_item(TOOL), None);
    }

    #[test]
    fn malformed_json_is_skipped() {
        assert_eq!(parse_item("{ not json"), None);
    }

    #[test]
    fn id_part_with_slash_is_skipped() {
        assert_eq!(parse_item(&game_with_app_name("Fixture/Racer")), None);
    }

    #[test]
    fn launch_uri_encodes_the_three_parts() {
        assert_eq!(
            apps_uri(ID, "action=launch&silent=true").as_deref(),
            Some(
                "com.epicgames.launcher://apps/fixturens%3Aitem00000000000000000000000000001%3AFixtureRacerApp?action=launch&silent=true"
            )
        );
    }

    #[test]
    fn install_uri_uses_the_install_action() {
        assert_eq!(
            apps_uri(ID, "action=install").as_deref(),
            Some(
                "com.epicgames.launcher://apps/fixturens%3Aitem00000000000000000000000000001%3AFixtureRacerApp?action=install"
            )
        );
    }

    #[test]
    fn launch_uri_of_two_part_id_is_none() {
        assert_eq!(apps_uri("fixturens:item1", "action=install"), None);
    }

    #[test]
    fn scan_returns_only_the_installed_game() {
        let dir = tempfile::tempdir().expect("tempdir");
        for (name, body) in [
            ("FixtureGame.item", GAME),
            ("FixtureDlc.item", DLC),
            ("FixtureIncomplete.item", INCOMPLETE),
            ("FixtureTool.item", TOOL),
            ("notes.txt", "not a manifest"),
            ("Broken.item", "{ not json"),
        ] {
            std::fs::write(dir.path().join(name), body).expect("write fixture");
        }

        let found = scan_manifests(dir.path()).expect("scan");

        assert_eq!(found.len(), 1);
    }

    #[test]
    fn scan_of_missing_directory_is_empty() {
        let dir = tempfile::tempdir().expect("tempdir");

        let found = scan_manifests(&dir.path().join("absent")).expect("scan");

        assert!(found.is_empty());
    }
}
