//! Steam reader: libraries from `libraryfolders.vdf`, installed games from `appmanifest_*.acf`.
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::{Handoff, Provider};
use crate::registry::{self, Hive};
use crate::vdf::{self, Vdf, VdfError};

const STEAM_KEY: &str = r"Software\Valve\Steam";
/// `StateFlags` bit for "fully installed"; other bits mean installing or updating.
const FLAG_INSTALLED: u64 = 4;
const REDISTRIBUTABLES_APPID: &str = "228980";
const TOOL_NAME_PREFIXES: [&str; 3] = [
    "Steamworks Common Redistributables",
    "Proton ",
    "Steam Linux Runtime",
];

pub struct SteamProvider;

impl Provider for SteamProvider {
    fn platform(&self) -> Platform {
        Platform::Steam
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        scan_libraries(&libraries()?)
    }

    fn launch(&self, game: &Game) -> Result<(), ProviderError> {
        open_app_uri("rungameid", game)
    }

    fn install(&self, game: &Game) -> Result<Handoff, ProviderError> {
        open_app_uri("install", game).map(|()| Handoff::Dialog)
    }

    fn uninstall(&self, game: &Game) -> Result<Handoff, ProviderError> {
        open_app_uri("uninstall", game).map(|()| Handoff::Dialog)
    }

    /// Every library's `steamapps`, where the `appmanifest_*.acf` files live.
    fn watch_paths(&self) -> Vec<PathBuf> {
        libraries()
            .unwrap_or_default()
            .into_iter()
            .map(|library| library.join("steamapps"))
            .collect()
    }
}

/// Every Steam library folder, the Steam folder itself last; empty when Steam or its
/// `libraryfolders.vdf` is not there.
fn libraries() -> Result<Vec<PathBuf>, ProviderError> {
    let Some(root) = steam_root()? else {
        return Ok(Vec::new());
    };
    let vdf_path = root.join("steamapps").join("libraryfolders.vdf");
    let text = match fs::read_to_string(&vdf_path) {
        Ok(text) => text,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(source) => {
            return Err(ProviderError::Io {
                path: vdf_path,
                source,
            });
        }
    };
    let mut libraries = parse_library_folders(&text).map_err(|e| ProviderError::Parse {
        what: vdf_path.display().to_string(),
        detail: e.to_string(),
    })?;
    push_unique(&mut libraries, root);
    Ok(libraries)
}

/// Appends `path` unless an equal path (ASCII case-insensitive, as on NTFS) is already there.
fn push_unique(paths: &mut Vec<PathBuf>, path: PathBuf) {
    let key = path.to_string_lossy().to_ascii_lowercase();
    if !paths
        .iter()
        .any(|p| p.to_string_lossy().to_ascii_lowercase() == key)
    {
        paths.push(path);
    }
}

fn parse_library_folders(text: &str) -> Result<Vec<PathBuf>, VdfError> {
    let doc = vdf::parse(text)?;
    let mut libraries = Vec::new();
    if let Some(folders) = doc.get("libraryfolders") {
        for (key, value) in folders.entries() {
            let numeric = !key.is_empty() && key.bytes().all(|b| b.is_ascii_digit());
            if let (true, Some(path)) = (numeric, value.get("path").and_then(Vdf::as_str)) {
                push_unique(&mut libraries, PathBuf::from(path));
            }
        }
    }
    Ok(libraries)
}

fn parse_app_manifest(text: &str, library: &Path) -> Option<FoundGame> {
    let doc = vdf::parse(text).ok()?;
    let state = doc.get("AppState")?;
    let field = |key: &str| state.get(key).and_then(Vdf::as_str);

    let flags: u64 = field("StateFlags")?.trim().parse().ok()?;
    if flags & FLAG_INSTALLED == 0 {
        return None;
    }
    let appid = field("appid")?;
    if appid.is_empty() || !appid.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let name = field("name")?.trim();
    if name.is_empty()
        || appid == REDISTRIBUTABLES_APPID
        || TOOL_NAME_PREFIXES.iter().any(|p| name.starts_with(p))
    {
        return None;
    }
    let installdir = field("installdir")?;
    if installdir.is_empty()
        || installdir.contains(['\\', '/', ':'])
        || matches!(installdir, "." | "..")
    {
        return None;
    }
    Some(FoundGame {
        platform: Platform::Steam,
        platform_id: appid.to_owned(),
        title: name.to_owned(),
        install_dir: library.join("steamapps").join("common").join(installdir),
        exe: None,
        launch_args: None,
        work_dir: None,
        size_bytes: field("SizeOnDisk").and_then(|s| s.trim().parse().ok()),
    })
}

fn scan_libraries(libraries: &[PathBuf]) -> Result<Vec<FoundGame>, ProviderError> {
    let mut games = Vec::new();
    for library in libraries {
        let steamapps = library.join("steamapps");
        let entries = match fs::read_dir(&steamapps) {
            Ok(entries) => entries,
            // A library on an unplugged drive is not an error.
            Err(e) if e.kind() == io::ErrorKind::NotFound => continue,
            Err(source) => {
                return Err(ProviderError::Io {
                    path: steamapps,
                    source,
                });
            }
        };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
            if !(name.starts_with("appmanifest_") && name.ends_with(".acf")) {
                continue;
            }
            // An unreadable manifest skips that game, not the scan.
            if let Some(game) = fs::read_to_string(entry.path())
                .ok()
                .and_then(|text| parse_app_manifest(&text, library))
            {
                games.push(game);
            }
        }
    }
    Ok(games)
}

pub(crate) fn steam_root() -> Result<Option<PathBuf>, ProviderError> {
    let value =
        registry::read_string(Hive::CurrentUser, STEAM_KEY, "SteamPath").map_err(|source| {
            ProviderError::Registry {
                key: format!(r"HKCU\{STEAM_KEY}"),
                source,
            }
        })?;
    Ok(value
        .filter(|v| !v.is_empty())
        .map(|v| PathBuf::from(v.replace('/', "\\"))))
}

/// The only place a Steam URI is built, `steam://<verb>/<appid>`; ids that are not all digits are refused.
fn app_uri(verb: &str, platform_id: &str) -> Option<String> {
    (!platform_id.is_empty() && platform_id.bytes().all(|b| b.is_ascii_digit()))
        .then(|| format!("steam://{verb}/{platform_id}"))
}

fn open_app_uri(verb: &str, game: &Game) -> Result<(), ProviderError> {
    let uri = app_uri(verb, &game.platform_id)
        .ok_or_else(|| ProviderError::NotLaunchable(game.title.clone()))?;
    Ok(launch::open_uri(&uri)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    const LIBRARY_FOLDERS: &str = include_str!("../../tests/fixtures/steam/libraryfolders.vdf");
    const QUEST: &str = include_str!("../../tests/fixtures/steam/appmanifest_1000001.acf");
    const DOWNLOAD: &str = include_str!("../../tests/fixtures/steam/appmanifest_1000002.acf");
    const REDIST: &str = include_str!("../../tests/fixtures/steam/appmanifest_228980.acf");

    fn manifest(appid: &str, name: &str, installdir: &str) -> String {
        format!(
            "\"AppState\"\n{{\n\t\"appid\"\t\t\"{appid}\"\n\t\"name\"\t\t\"{name}\"\n\t\"StateFlags\"\t\t\"4\"\n\t\"installdir\"\t\t\"{installdir}\"\n}}\n"
        )
    }

    fn library() -> PathBuf {
        PathBuf::from(r"C:\Fixture\Steam")
    }

    #[test]
    fn library_paths_keep_order_and_unescape_backslashes() {
        let libraries = parse_library_folders(LIBRARY_FOLDERS).unwrap();

        assert_eq!(
            libraries,
            vec![
                PathBuf::from(r"C:\Fixture\Steam"),
                PathBuf::from(r"D:\FixtureLibrary")
            ]
        );
    }

    #[test]
    fn installed_manifest_parses_with_exact_install_dir() {
        let game = parse_app_manifest(QUEST, &library()).unwrap();

        assert_eq!(game.title, "Fixture Quest");
        assert_eq!(game.platform_id, "1000001");
        assert_eq!(
            game.install_dir,
            PathBuf::from(r"C:\Fixture\Steam\steamapps\common\Fixture Quest")
        );
        assert_eq!(game.size_bytes, Some(5_000_000));
    }

    #[test]
    fn downloading_manifest_is_skipped() {
        assert_eq!(parse_app_manifest(DOWNLOAD, &library()), None);
    }

    #[test]
    fn redistributables_are_skipped() {
        assert_eq!(parse_app_manifest(REDIST, &library()), None);
    }

    #[test]
    fn tool_name_prefix_is_skipped() {
        let text = manifest("1000009", "Proton 9.0", "Proton 9.0");

        assert_eq!(parse_app_manifest(&text, &library()), None);
    }

    #[test]
    fn traversing_installdir_is_skipped() {
        let text = manifest("1000003", "Evil", r"..\\evil");

        assert_eq!(parse_app_manifest(&text, &library()), None);
    }

    #[test]
    fn app_uri_is_built_for_digit_ids_only() {
        assert_eq!(
            app_uri("rungameid", "1000001"),
            Some("steam://rungameid/1000001".to_owned())
        );
    }

    #[test]
    fn install_and_uninstall_uris_name_the_appid() {
        assert_eq!(
            [
                app_uri("install", "1000001"),
                app_uri("uninstall", "1000001")
            ],
            [
                Some("steam://install/1000001".to_owned()),
                Some("steam://uninstall/1000001".to_owned())
            ]
        );
    }

    #[test]
    fn app_uri_refuses_injected_id() {
        assert_eq!(app_uri("rungameid", "1000001&x"), None);
    }

    #[test]
    fn app_uri_refuses_empty_id() {
        assert_eq!(app_uri("uninstall", ""), None);
    }

    #[test]
    fn scan_libraries_returns_only_valid_manifests() {
        let dir = tempfile::tempdir().unwrap();
        let apps = dir.path().join("steamapps");
        fs::create_dir_all(&apps).unwrap();
        fs::write(apps.join("appmanifest_1000001.acf"), QUEST).unwrap();
        fs::write(
            apps.join("appmanifest_1000004.acf"),
            manifest("1000004", "Fixture Two", "Fixture Two"),
        )
        .unwrap();
        fs::write(apps.join("appmanifest_1000005.acf"), "\"AppState\" {").unwrap();
        fs::write(apps.join("libraryfolders.vdf"), LIBRARY_FOLDERS).unwrap();

        let mut ids: Vec<String> = scan_libraries(&[dir.path().to_path_buf()])
            .unwrap()
            .into_iter()
            .map(|g| g.platform_id)
            .collect();
        ids.sort();

        assert_eq!(ids, vec!["1000001", "1000004"]);
    }

    #[test]
    fn library_without_steamapps_gives_nothing() {
        let dir = tempfile::tempdir().unwrap();

        assert_eq!(
            scan_libraries(&[dir.path().to_path_buf()]).unwrap(),
            Vec::new()
        );
    }
}
