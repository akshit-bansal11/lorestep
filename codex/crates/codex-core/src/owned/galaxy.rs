//! GOG Galaxy 2's library database: every release the user owns on GOG, and on Steam when that integration is linked.
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OpenFlags};
use serde_json::Value;

use crate::error::CoreError;
use crate::game::OwnedGame;
use crate::platform::Platform;

/// One row per owned release and title or image piece; `title` rows sort before `originalTitle` rows.
const OWNED: &str = "SELECT lr.releaseKey, t.type, gp.value FROM LibraryReleases lr
JOIN GamePieces gp ON gp.releaseKey = lr.releaseKey
JOIN GamePieceTypes t ON t.id = gp.gamePieceTypeId
WHERE t.type IN ('title', 'originalTitle', 'originalImages')
ORDER BY lr.releaseKey, t.type = 'originalTitle'";

/// `%ProgramData%\GOG.com\Galaxy\storage\galaxy-2.0.db`; `None` when `ProgramData` is not set.
pub fn default_db_path() -> Option<PathBuf> {
    std::env::var_os("ProgramData").map(|base| {
        PathBuf::from(base)
            .join("GOG.com")
            .join("Galaxy")
            .join("storage")
            .join("galaxy-2.0.db")
    })
}

/// A read-only, immutable SQLite URI: Galaxy may hold the file open, and Codex never writes it.
fn read_only_uri(path: &Path) -> String {
    let text = path
        .to_string_lossy()
        .replace('\\', "/")
        .replace('%', "%25")
        .replace('?', "%3f")
        .replace('#', "%23");
    format!("file:{text}?mode=ro&immutable=1")
}

/// `steam_<appid>` and `gog_<product id>` map onto the ids the installed-game providers use.
/// Anything else is skipped: Galaxy's `epic_<...>` keys do not match the Epic provider's
/// `namespace:item:app` id, so they could never merge with an installed Epic row.
fn parse_release_key(key: &str) -> Option<(Platform, &str)> {
    let (prefix, id) = key.split_once('_')?;
    let platform = match prefix {
        "steam" => Platform::Steam,
        "gog" => Platform::Gog,
        _ => return None,
    };
    (!id.is_empty() && id.bytes().all(|b| b.is_ascii_digit())).then_some((platform, id))
}

/// The title inside a piece's JSON value, e.g. `{"title":"..."}`; `None` when malformed or blank.
fn parse_title(kind: &str, value: &str) -> Option<String> {
    let json: Value = serde_json::from_str(value).ok()?;
    let title = json
        .get(kind)
        .or_else(|| json.get("title"))?
        .as_str()?
        .trim();
    (!title.is_empty()).then(|| title.to_owned())
}

/// A string field of `json` that is an `https://` URL; anything else is dropped so the UI only loads secure images.
pub(crate) fn https_url(json: &Value, field: &str) -> Option<String> {
    let url = json.get(field)?.as_str()?.trim();
    (url.len() > "https://".len() && url.starts_with("https://")).then(|| url.to_owned())
}

/// `(cover, hero)` from an `originalImages` piece: `verticalCover` and `background`.
fn parse_images(value: &str) -> (Option<String>, Option<String>) {
    match serde_json::from_str::<Value>(value) {
        Ok(json) => (
            https_url(&json, "verticalCover"),
            https_url(&json, "background"),
        ),
        Err(_) => (None, None),
    }
}

/// Every owned Steam and GOG release in Galaxy's database at `db_path`, one per release key, with its art.
/// A missing file returns an empty list; malformed keys and titles are skipped, malformed images are left out.
pub fn read_owned(db_path: &Path) -> Result<Vec<OwnedGame>, CoreError> {
    if !db_path.is_file() {
        return Ok(Vec::new());
    }
    let flags = OpenFlags::SQLITE_OPEN_READ_ONLY
        | OpenFlags::SQLITE_OPEN_URI
        | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let conn = Connection::open_with_flags(read_only_uri(db_path), flags)?;
    let mut stmt = conn.prepare(OWNED)?;
    let mut rows = stmt.query([])?;
    let mut owned: BTreeMap<String, OwnedGame> = BTreeMap::new();
    while let Some(row) = rows.next()? {
        let key: String = row.get(0)?;
        let kind: String = row.get(1)?;
        let value: String = row.get(2)?;
        let Some((platform, id)) = parse_release_key(&key) else {
            continue;
        };
        let id = id.to_owned();
        let game = owned.entry(key).or_insert_with(|| OwnedGame {
            platform,
            platform_id: id,
            title: String::new(),
            cover_url: None,
            hero_url: None,
        });
        if kind == "originalImages" {
            (game.cover_url, game.hero_url) = parse_images(&value);
        } else if game.title.is_empty() {
            game.title = parse_title(&kind, &value).unwrap_or_default();
        }
    }
    Ok(owned
        .into_values()
        .filter(|g| !g.title.is_empty())
        .collect())
}

/// Writes a Galaxy-shaped database at `path` holding only what `OWNED` reads.
/// Each piece is `(release key, piece type, JSON value)`; every key used becomes an owned release.
#[cfg(test)]
pub(crate) fn write_test_db(path: &Path, pieces: &[(&str, &str, &str)]) {
    let conn = Connection::open(path).unwrap();
    conn.execute_batch(
        "CREATE TABLE LibraryReleases (id INTEGER PRIMARY KEY, userId INTEGER, releaseKey TEXT);
         CREATE TABLE GamePieceTypes (id INTEGER PRIMARY KEY, type TEXT);
         CREATE TABLE GamePieces (releaseKey TEXT, gamePieceTypeId INTEGER, userId INTEGER, value TEXT, languageId INTEGER);
         INSERT INTO GamePieceTypes (id, type) VALUES (1, 'title'), (2, 'originalTitle'), (3, 'summary'), (4, 'originalImages');",
    )
    .unwrap();
    for (key, kind, value) in pieces {
        conn.execute(
            "INSERT INTO LibraryReleases (userId, releaseKey)
             SELECT 1, ?1 WHERE NOT EXISTS (SELECT 1 FROM LibraryReleases WHERE releaseKey = ?1)",
            [key],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO GamePieces (releaseKey, gamePieceTypeId, userId, value, languageId)
             SELECT ?1, id, 1, ?3, 1 FROM GamePieceTypes WHERE type = ?2",
            [key, kind, value],
        )
        .unwrap();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn owned(platform: Platform, id: &str, title: &str) -> OwnedGame {
        OwnedGame {
            platform,
            platform_id: id.to_owned(),
            title: title.to_owned(),
            cover_url: None,
            hero_url: None,
        }
    }

    #[test]
    fn original_images_give_https_cover_and_hero_only() {
        let games = read(&[
            ("gog_1", "title", r#"{"title":"Test Art"}"#),
            (
                "gog_1",
                "originalImages",
                r#"{"background":"https://images.example.test/bg.jpg","squareIcon":"https://images.example.test/sq.png","verticalCover":"https://images.example.test/cover.jpg"}"#,
            ),
            ("steam_2", "title", r#"{"title":"Test Insecure"}"#),
            (
                "steam_2",
                "originalImages",
                r#"{"background":"http://images.example.test/bg.jpg","verticalCover":"javascript:alert(1)"}"#,
            ),
            ("gog_3", "originalImages", "not json"),
            ("gog_3", "title", r#"{"title":"Test Bad Images"}"#),
            (
                "gog_4",
                "originalImages",
                r#"{"verticalCover":"https://images.example.test/no-title.jpg"}"#,
            ),
        ]);

        let art = OwnedGame {
            cover_url: Some("https://images.example.test/cover.jpg".to_owned()),
            hero_url: Some("https://images.example.test/bg.jpg".to_owned()),
            ..owned(Platform::Gog, "1", "Test Art")
        };
        assert_eq!(
            games,
            [
                art,
                owned(Platform::Gog, "3", "Test Bad Images"),
                owned(Platform::Steam, "2", "Test Insecure"),
            ]
        );
    }

    fn read(pieces: &[(&str, &str, &str)]) -> Vec<OwnedGame> {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("galaxy-2.0.db");
        write_test_db(&path, pieces);
        read_owned(&path).unwrap()
    }

    #[test]
    fn steam_and_gog_keys_map_to_platform_ids() {
        let dir = tempfile::tempdir().unwrap();
        let sub = dir.path().join("Test #1 %20");
        std::fs::create_dir(&sub).unwrap();
        let path = sub.join("galaxy-2.0.db");
        write_test_db(
            &path,
            &[
                ("steam_1000001", "title", r#"{"title":"Test Steam Game"}"#),
                ("gog_2000002", "title", r#"{"title":"Test GOG Game"}"#),
            ],
        );

        let games = read_owned(&path).unwrap();

        assert_eq!(
            games,
            [
                owned(Platform::Gog, "2000002", "Test GOG Game"),
                owned(Platform::Steam, "1000001", "Test Steam Game"),
            ]
        );
    }

    #[test]
    fn title_wins_over_original_title() {
        let games = read(&[
            ("gog_1", "originalTitle", r#"{"originalTitle":"Test Orig"}"#),
            ("gog_1", "title", r#"{"title":"Test Title"}"#),
        ]);

        assert_eq!(games, [owned(Platform::Gog, "1", "Test Title")]);
    }

    #[test]
    fn malformed_title_falls_back_to_original_title() {
        let games = read(&[
            ("gog_1", "title", "not json"),
            ("gog_1", "originalTitle", r#"{"originalTitle":"Test Orig"}"#),
        ]);

        assert_eq!(games, [owned(Platform::Gog, "1", "Test Orig")]);
    }

    #[test]
    fn unknown_prefix_and_malformed_keys_and_titles_are_skipped() {
        let games = read(&[
            ("epic_abc123", "title", r#"{"title":"Test Epic Game"}"#),
            ("steam_12x", "title", r#"{"title":"Test Bad Id"}"#),
            ("gog_", "title", r#"{"title":"Test Empty Id"}"#),
            ("steam", "title", r#"{"title":"Test No Id"}"#),
            ("steam_5", "title", r#"{"title":"   "}"#),
            ("steam_6", "title", "not json"),
            ("steam_7", "summary", r#"{"summary":"Test Summary"}"#),
        ]);

        assert!(games.is_empty());
    }

    #[test]
    fn missing_file_is_an_empty_list() {
        let dir = tempfile::tempdir().unwrap();

        let games = read_owned(&dir.path().join("galaxy-2.0.db")).unwrap();

        assert!(games.is_empty());
    }
}
