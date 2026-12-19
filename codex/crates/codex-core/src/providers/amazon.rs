//! Amazon Games installs: the launcher's `GameInstallInfo.sqlite`.
use std::path::{Path, PathBuf};

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::owned::galaxy::open_read_only;
use crate::platform::Platform;
use crate::provider::Provider;

const INSTALLED: &str =
    "SELECT Id, ProductTitle, InstallDirectory FROM DbSet WHERE Installed = 1 ORDER BY Id";

pub struct AmazonProvider {
    db_path: Option<PathBuf>,
}

impl AmazonProvider {
    /// Reads `%LOCALAPPDATA%\Amazon Games\Data\Games\Sql\GameInstallInfo.sqlite`.
    pub fn new() -> Self {
        Self::with_path(std::env::var_os("LOCALAPPDATA").map(|base| {
            PathBuf::from(base)
                .join("Amazon Games")
                .join("Data")
                .join("Games")
                .join("Sql")
                .join("GameInstallInfo.sqlite")
        }))
    }

    pub fn with_path(db_path: Option<PathBuf>) -> Self {
        Self { db_path }
    }
}

impl Default for AmazonProvider {
    fn default() -> Self {
        Self::new()
    }
}

/// An id that can sit in `amazon-games://play/<id>`: `amzn1.adg.product.<uuid>`.
fn is_product_id(id: &str) -> bool {
    !id.is_empty()
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
}

fn scan_db(path: &Path) -> Result<Vec<FoundGame>, ProviderError> {
    if !path.is_file() {
        return Ok(Vec::new());
    }
    let map = |e| ProviderError::sqlite(path, e);
    let conn = open_read_only(path).map_err(map)?;
    let mut stmt = conn.prepare(INSTALLED).map_err(map)?;
    let rows = stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })
        .map_err(map)?;
    let mut found = Vec::new();
    for row in rows {
        let (id, title, dir) = row.map_err(map)?;
        if is_product_id(&id) && !title.trim().is_empty() && !dir.trim().is_empty() {
            found.push(FoundGame {
                platform: Platform::Amazon,
                platform_id: id,
                title: title.trim().to_owned(),
                install_dir: PathBuf::from(dir.trim()),
                exe: None,
                launch_args: None,
                work_dir: None,
                size_bytes: None,
            });
        }
    }
    Ok(found)
}

impl Provider for AmazonProvider {
    fn platform(&self) -> Platform {
        Platform::Amazon
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        self.db_path.as_deref().map_or(Ok(Vec::new()), scan_db)
    }

    fn launch(&self, game: &Game) -> Result<(), ProviderError> {
        if !is_product_id(&game.platform_id) {
            return Err(ProviderError::NotLaunchable(game.title.clone()));
        }
        launch::open_uri(&format!("amazon-games://play/{}", game.platform_id))?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use rusqlite::Connection;

    use super::*;

    fn write_db(path: &Path, rows: &[(&str, &str, &str, i64)]) {
        let conn = Connection::open(path).unwrap();
        conn.execute_batch(
            "CREATE TABLE DbSet (Id TEXT PRIMARY KEY, ProductTitle TEXT, InstallDirectory TEXT, Installed INTEGER);",
        )
        .unwrap();
        for (id, title, dir, installed) in rows {
            conn.execute(
                "INSERT INTO DbSet (Id, ProductTitle, InstallDirectory, Installed) VALUES (?1, ?2, ?3, ?4)",
                rusqlite::params![id, title, dir, installed],
            )
            .unwrap();
        }
    }

    #[test]
    fn only_installed_rows_are_listed() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("GameInstallInfo.sqlite");
        write_db(
            &path,
            &[
                (
                    "amzn1.adg.product.fixture-0001",
                    "Fixture Rogue",
                    r"C:\Fixture\Amazon Games\Library\Fixture Rogue",
                    1,
                ),
                ("amzn1.adg.product.fixture-0002", "Fixture Gone", "", 0),
            ],
        );

        let found = scan_db(&path).unwrap();

        assert_eq!(found.len(), 1);
        assert_eq!(found[0].platform_id, "amzn1.adg.product.fixture-0001");
        assert_eq!(found[0].title, "Fixture Rogue");
        assert_eq!(
            found[0].install_dir,
            PathBuf::from(r"C:\Fixture\Amazon Games\Library\Fixture Rogue")
        );
    }

    #[test]
    fn id_with_a_slash_is_skipped() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("GameInstallInfo.sqlite");
        write_db(&path, &[("bad/id", "Fixture Bad", r"C:\Fixture\Bad", 1)]);
        assert!(scan_db(&path).unwrap().is_empty());
    }

    #[test]
    fn missing_database_is_empty() {
        let dir = tempfile::tempdir().unwrap();
        assert!(
            scan_db(&dir.path().join("absent.sqlite"))
                .unwrap()
                .is_empty()
        );
    }

    #[test]
    fn file_that_is_not_a_database_is_an_error() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("GameInstallInfo.sqlite");
        std::fs::write(
            &path,
            "not sqlite at all, not sqlite at all, not sqlite at all",
        )
        .unwrap();
        assert!(scan_db(&path).is_err());
    }
}
