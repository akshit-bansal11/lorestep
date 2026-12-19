//! itch.io app installs: the `caves` table of the app's `butler.db`.
use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::owned::galaxy::open_read_only;
use crate::platform::Platform;
use crate::provider::Provider;

const CAVES: &str = "SELECT c.id, g.title, c.verdict, c.installed_size
FROM caves c JOIN games g ON g.id = c.game_id ORDER BY c.id";

pub struct ItchProvider {
    db_path: Option<PathBuf>,
}

impl ItchProvider {
    /// Reads `%APPDATA%\itch\db\butler.db`.
    pub fn new() -> Self {
        Self::with_path(std::env::var_os("APPDATA").map(|base| {
            PathBuf::from(base)
                .join("itch")
                .join("db")
                .join("butler.db")
        }))
    }

    pub fn with_path(db_path: Option<PathBuf>) -> Self {
        Self { db_path }
    }
}

impl Default for ItchProvider {
    fn default() -> Self {
        Self::new()
    }
}

/// A cave id is a UUID; anything else cannot go in `itch://caves/<id>/launch`.
fn is_cave_id(id: &str) -> bool {
    !id.is_empty() && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

/// The install folder from a cave's `verdict` JSON (`{"basePath": "..."}`); `None` when absent or blank.
fn base_path(verdict: &str) -> Option<PathBuf> {
    let json: Value = serde_json::from_str(verdict).ok()?;
    let path = json.get("basePath")?.as_str()?.trim();
    (!path.is_empty()).then(|| PathBuf::from(path))
}

fn scan_db(path: &Path) -> Result<Vec<FoundGame>, ProviderError> {
    if !path.is_file() {
        return Ok(Vec::new());
    }
    let map = |e| ProviderError::sqlite(path, e);
    let conn = open_read_only(path).map_err(map)?;
    let mut stmt = conn.prepare(CAVES).map_err(map)?;
    let rows = stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, Option<String>>(2)?,
                row.get::<_, Option<i64>>(3)?,
            ))
        })
        .map_err(map)?;
    let mut found = Vec::new();
    for row in rows {
        let (id, title, verdict, size) = row.map_err(map)?;
        let Some(install_dir) = verdict.as_deref().and_then(base_path) else {
            continue;
        };
        if is_cave_id(&id) && !title.trim().is_empty() {
            found.push(FoundGame {
                platform: Platform::Itch,
                platform_id: id,
                title: title.trim().to_owned(),
                install_dir,
                exe: None,
                launch_args: None,
                work_dir: None,
                size_bytes: size.and_then(|s| u64::try_from(s).ok()).filter(|s| *s > 0),
            });
        }
    }
    Ok(found)
}

impl Provider for ItchProvider {
    fn platform(&self) -> Platform {
        Platform::Itch
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        self.db_path.as_deref().map_or(Ok(Vec::new()), scan_db)
    }

    fn launch(&self, game: &Game) -> Result<(), ProviderError> {
        if !is_cave_id(&game.platform_id) {
            return Err(ProviderError::NotLaunchable(game.title.clone()));
        }
        launch::open_uri(&format!("itch://caves/{}/launch", game.platform_id))?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use rusqlite::Connection;

    use super::*;

    const CAVE: &str = "00000000-0000-4000-8000-000000000001";

    fn write_db(path: &Path, caves: &[(&str, i64, Option<&str>, i64)]) {
        let conn = Connection::open(path).unwrap();
        conn.execute_batch(
            "CREATE TABLE games (id INTEGER PRIMARY KEY, title TEXT);
             CREATE TABLE caves (id TEXT PRIMARY KEY, game_id INTEGER, verdict TEXT, installed_size INTEGER);
             INSERT INTO games (id, title) VALUES (1, 'Fixture Jam Game'), (2, 'Fixture Other Game');",
        )
        .unwrap();
        for (id, game_id, verdict, size) in caves {
            conn.execute(
                "INSERT INTO caves (id, game_id, verdict, installed_size) VALUES (?1, ?2, ?3, ?4)",
                rusqlite::params![id, game_id, verdict, size],
            )
            .unwrap();
        }
    }

    #[test]
    fn cave_is_listed_with_folder_and_size() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("butler.db");
        let verdict = r#"{"basePath":"C:\\Fixture\\itch\\apps\\fixture-jam-game","candidates":[]}"#;
        write_db(&path, &[(CAVE, 1, Some(verdict), 2048)]);

        let found = scan_db(&path).unwrap();

        assert_eq!(found.len(), 1);
        assert_eq!(found[0].platform_id, CAVE);
        assert_eq!(found[0].title, "Fixture Jam Game");
        assert_eq!(
            found[0].install_dir,
            PathBuf::from(r"C:\Fixture\itch\apps\fixture-jam-game")
        );
        assert_eq!(found[0].size_bytes, Some(2048));
    }

    #[test]
    fn cave_without_a_base_path_is_skipped() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("butler.db");
        write_db(
            &path,
            &[(CAVE, 1, None, 0), ("cave-2", 2, Some("{not json"), 0)],
        );
        assert!(scan_db(&path).unwrap().is_empty());
    }

    #[test]
    fn missing_database_is_empty() {
        let dir = tempfile::tempdir().unwrap();
        assert!(scan_db(&dir.path().join("absent.db")).unwrap().is_empty());
    }

    #[test]
    fn cave_id_with_a_slash_is_not_launchable() {
        assert!(is_cave_id(CAVE));
        assert!(!is_cave_id("a/b"));
    }
}
