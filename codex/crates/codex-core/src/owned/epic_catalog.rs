//! Epic Games Launcher's catalog cache: the games the user owns on Epic, installed or not, with their art.
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use serde::Deserialize;
use serde_json::Value;

use crate::base64::{self, Alphabet};
use crate::error::CoreError;
use crate::game::OwnedGame;
use crate::owned::https_url;
use crate::platform::Platform;
use crate::providers::epic;

/// `%ProgramData%\Epic\EpicGamesLauncher\Data\Catalog\catcache.bin`; `None` when `ProgramData` is not set.
pub fn default_path() -> Option<PathBuf> {
    std::env::var_os("ProgramData")
        .map(|base| PathBuf::from(base).join(r"Epic\EpicGamesLauncher\Data\Catalog\catcache.bin"))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Item {
    #[serde(default)]
    id: String,
    #[serde(default)]
    namespace: String,
    #[serde(default)]
    title: String,
    #[serde(default)]
    categories: Vec<Category>,
    #[serde(default)]
    main_game_item: Option<MainGame>,
    #[serde(default)]
    release_info: Vec<Release>,
    #[serde(default)]
    key_images: Vec<KeyImage>,
}

#[derive(Deserialize)]
struct Category {
    #[serde(default)]
    path: String,
}

/// Every item has one; only a DLC's names a game (a base game's `id` is empty).
#[derive(Deserialize)]
struct MainGame {
    #[serde(default)]
    id: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Release {
    #[serde(default)]
    app_id: String,
}

#[derive(Deserialize)]
struct KeyImage {
    #[serde(default, rename = "type")]
    kind: String,
    #[serde(default)]
    url: String,
}

/// `None` for DLC, non-games, a missing or unsafe id part, or a blank title.
fn owned_game(item: Item) -> Option<OwnedGame> {
    let is_dlc = item.main_game_item.is_some_and(|m| !m.id.is_empty());
    let is_game = item.categories.iter().any(|c| c.path == "games");
    let title = item.title.trim();
    if is_dlc || !is_game || title.is_empty() {
        return None;
    }
    let app_id = &item.release_info.first()?.app_id;
    let image = |kind: &str| {
        item.key_images
            .iter()
            .filter(|i| i.kind == kind)
            .find_map(|i| https_url(&i.url))
    };
    Some(OwnedGame {
        platform: Platform::Epic,
        platform_id: epic::platform_id(&item.namespace, &item.id, app_id)?,
        title: title.to_owned(),
        cover_url: image("DieselGameBoxTall"),
        hero_url: image("DieselGameBox").or_else(|| image("DieselGameBoxWide")),
    })
}

/// Every game in the Epic catalog cache at `path`. A missing file returns an empty list;
/// malformed items, DLC and non-games are skipped. A file that is not base64 JSON is `CoreError::Parse`.
pub fn read_owned(path: &Path) -> Result<Vec<OwnedGame>, CoreError> {
    let raw = match std::fs::read(path) {
        Ok(raw) => raw,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
        Err(source) => {
            return Err(CoreError::Io {
                path: path.to_path_buf(),
                source,
            });
        }
    };
    let invalid = |detail: String| CoreError::Parse {
        what: "Epic's catalog cache".to_owned(),
        detail,
    };
    let json =
        base64::decode(&raw, Alphabet::Standard).ok_or_else(|| invalid("not base64".to_owned()))?;
    let items: Vec<Value> = serde_json::from_slice(&json).map_err(|e| invalid(e.to_string()))?;
    Ok(items
        .into_iter()
        .filter_map(|v| serde_json::from_value(v).ok())
        .filter_map(owned_game)
        .collect())
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::provider::Provider;
    use crate::providers::epic::EpicProvider;

    /// Base64-encodes `bytes` the way the launcher writes `catcache.bin`, so tests can build one.
    fn encode_base64(bytes: &[u8]) -> String {
        base64::encode(bytes, Alphabet::Standard, true)
    }

    /// A synthetic catalog item; tests override fields with `json!` merges.
    fn item(id: &str, title: &str) -> Value {
        json!({
            "id": id,
            "namespace": "fixturens",
            "title": title,
            "categories": [{"name": "", "path": "games"}, {"name": "", "path": "applications"}],
            "mainGameItem": {"namespace": "", "id": ""},
            "releaseInfo": [{"appId": format!("{id}App"), "platform": ["Windows"]}],
            "keyImages": [
                {"type": "DieselGameBoxTall", "url": "https://cdn.example.test/tall.jpg"},
                {"type": "DieselGameBox", "url": "https://cdn.example.test/wide.jpg"}
            ]
        })
    }

    fn with(mut base: Value, field: &str, value: Value) -> Value {
        base[field] = value;
        base
    }

    fn read(items: &[Value]) -> Vec<OwnedGame> {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("catcache.bin");
        let text = serde_json::to_vec(items).unwrap();
        std::fs::write(&path, encode_base64(&text)).unwrap();
        read_owned(&path).unwrap()
    }

    #[test]
    fn game_is_kept_with_its_art_and_epic_id() {
        let games = read(&[item("item1", "Test Epic Game")]);

        assert_eq!(
            games,
            [OwnedGame {
                platform: Platform::Epic,
                platform_id: "fixturens:item1:item1App".to_owned(),
                title: "Test Epic Game".to_owned(),
                cover_url: Some("https://cdn.example.test/tall.jpg".to_owned()),
                hero_url: Some("https://cdn.example.test/wide.jpg".to_owned()),
            }]
        );
    }

    #[test]
    fn dlc_non_game_missing_app_id_and_blank_title_are_dropped() {
        let games = read(&[
            with(
                item("dlc1", "Test DLC"),
                "mainGameItem",
                json!({"namespace": "fixturens", "id": "item1"}),
            ),
            with(
                item("tool1", "Test Tool"),
                "categories",
                json!([{"path": "software"}, {"path": "applications"}]),
            ),
            with(
                item("noapp1", "Test No App"),
                "releaseInfo",
                json!([{"appId": ""}]),
            ),
            with(item("norel1", "Test No Release"), "releaseInfo", json!([])),
            item("bad/id", "Test Unsafe Id"),
            item("blank1", "   "),
            json!({"unexpected": true}),
            json!(42),
        ]);

        assert!(games.is_empty());
    }

    #[test]
    fn non_https_art_is_dropped_and_wide_box_is_the_hero_fallback() {
        let images = json!([
            {"type": "DieselGameBoxTall", "url": "http://cdn.example.test/tall.jpg"},
            {"type": "DieselGameBoxWide", "url": "https://cdn.example.test/wider.jpg"}
        ]);
        let games = read(&[with(item("item1", "Test Art"), "keyImages", images)]);

        assert_eq!(games[0].cover_url, None);
        assert_eq!(
            games[0].hero_url.as_deref(),
            Some("https://cdn.example.test/wider.jpg")
        );
    }

    #[test]
    fn platform_id_matches_the_installed_epic_provider() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(
            dir.path().join("FixtureGame.item"),
            include_str!("../../tests/fixtures/epic/FixtureGame.item"),
        )
        .unwrap();
        let installed = EpicProvider::with_dir(dir.path().to_path_buf())
            .scan()
            .unwrap();
        let catalog = with(
            item("item00000000000000000000000000001", "Fixture Racer"),
            "releaseInfo",
            json!([{"appId": "FixtureRacerApp"}]),
        );

        let owned = read(&[catalog]);

        assert_eq!(owned[0].platform_id, installed[0].platform_id);
    }

    #[test]
    fn missing_file_is_empty_and_garbage_is_a_parse_error() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("catcache.bin");

        let missing = read_owned(&path).unwrap();
        std::fs::write(&path, "not base64!").unwrap();
        let garbage = read_owned(&path);
        std::fs::write(&path, encode_base64(b"{not json")).unwrap();
        let bad_json = read_owned(&path);

        assert!(missing.is_empty());
        assert!(matches!(garbage, Err(CoreError::Parse { .. })));
        assert!(matches!(bad_json, Err(CoreError::Parse { .. })));
    }
}
