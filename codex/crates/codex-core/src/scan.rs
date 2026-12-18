//! Runs every provider and stores what each found, then adds the games the user owns but has not installed.
use std::path::Path;

use serde::Serialize;

use crate::error::CoreError;
use crate::library::Library;
use crate::owned::{epic_catalog, galaxy};
use crate::platform::Platform;
use crate::playtime;
use crate::provider::Provider;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StoreStatus {
    pub platform: Platform,
    /// Names the store: "Couldn't read Epic: ...".
    pub error: Option<String>,
}

pub struct ScanOutcome {
    pub changed: bool,
    pub stores: Vec<StoreStatus>,
}

/// Runs every provider; a provider's error is recorded in its `StoreStatus`, leaves that store's cached rows untouched,
/// and never stops the others. Then adds every game GOG Galaxy and Epic's catalog cache say the user owns
/// as a not-installed row. A game no store reports any more keeps its row and becomes not installed;
/// rows are never deleted. Last, Steam's own playtime is read from this PC, if it is there.
/// Only a library database error returns `Err`.
pub fn scan_all(
    providers: &[Box<dyn Provider>],
    library: &Library,
) -> Result<ScanOutcome, CoreError> {
    let mut outcome = scan_with_owned(
        providers,
        library,
        galaxy::default_db_path().as_deref(),
        epic_catalog::default_path().as_deref(),
    )?;
    outcome.changed |= library.set_steam_playtime(&playtime::read_local())?;
    Ok(outcome)
}

/// Puts a failure to read owned games on `platform`'s status, unless it already has an error of its own.
fn warn_owned(stores: &mut Vec<StoreStatus>, platform: Platform, message: String) {
    match stores.iter_mut().find(|s| s.platform == platform) {
        Some(status) => {
            if status.error.is_none() {
                status.error = Some(message);
            }
        }
        None => stores.push(StoreStatus {
            platform,
            error: Some(message),
        }),
    }
}

/// `scan_all` with the Galaxy database at `galaxy_db` and Epic's catalog cache at `epic_cache`;
/// `None` skips that source of owned games.
pub(crate) fn scan_with_owned(
    providers: &[Box<dyn Provider>],
    library: &Library,
    galaxy_db: Option<&Path>,
    epic_cache: Option<&Path>,
) -> Result<ScanOutcome, CoreError> {
    let mut changed = false;
    let mut stores = Vec::with_capacity(providers.len());
    for provider in providers {
        let platform = provider.platform();
        let error = match provider.scan() {
            Ok(found) => {
                changed |= library.apply_scan(platform, &found)?;
                None
            }
            Err(e) => Some(format!("Couldn't read {}: {e}", platform.label())),
        };
        stores.push(StoreStatus { platform, error });
    }
    if let Some(path) = galaxy_db {
        match galaxy::read_owned(path) {
            Ok(owned) => changed |= library.upsert_owned(&owned)? > 0,
            Err(e) => warn_owned(
                &mut stores,
                Platform::Gog,
                format!("Couldn't read the games you own from GOG Galaxy: {e}"),
            ),
        }
    }
    if let Some(path) = epic_cache {
        match epic_catalog::read_owned(path) {
            Ok(owned) => changed |= library.upsert_owned(&owned)? > 0,
            Err(e) => warn_owned(
                &mut stores,
                Platform::Epic,
                format!("Couldn't read the games you own on Epic: {e}"),
            ),
        }
    }
    Ok(ScanOutcome { changed, stores })
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;
    use crate::error::ProviderError;
    use crate::game::{FoundGame, Game};

    struct Fake {
        platform: Platform,
        fails: bool,
        found: Vec<FoundGame>,
    }

    impl Provider for Fake {
        fn platform(&self) -> Platform {
            self.platform
        }
        fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
            if self.fails {
                return Err(ProviderError::Parse {
                    what: "manifest".into(),
                    detail: "bad".into(),
                });
            }
            Ok(self.found.clone())
        }
        fn launch(&self, _game: &Game) -> Result<(), ProviderError> {
            Ok(())
        }
    }

    fn found(platform: Platform, id: &str) -> FoundGame {
        FoundGame {
            platform,
            platform_id: id.into(),
            title: format!("Game {id}"),
            install_dir: PathBuf::from(format!("C:\\Games\\{id}")),
            exe: None,
            launch_args: None,
            work_dir: None,
            size_bytes: None,
        }
    }

    fn fake(platform: Platform, fails: bool, ids: &[&str]) -> Box<dyn Provider> {
        Box::new(Fake {
            platform,
            fails,
            found: ids.iter().map(|id| found(platform, id)).collect(),
        })
    }

    /// Scans without Galaxy, so tests never read this machine's real library.
    fn scan(providers: &[Box<dyn Provider>], library: &Library) -> Result<ScanOutcome, CoreError> {
        scan_with_owned(providers, library, None, None)
    }

    fn install_dirs(library: &Library) -> Vec<(String, Option<String>)> {
        let mut rows: Vec<_> = library
            .games()
            .unwrap()
            .into_iter()
            .map(|g| (g.platform_id, g.install_dir))
            .collect();
        rows.sort();
        rows
    }

    #[test]
    fn owned_games_merge_with_installed_and_survive_every_rescan() {
        let dir = tempfile::tempdir().unwrap();
        let db = dir.path().join("galaxy-2.0.db");
        galaxy::write_test_db(
            &db,
            &[
                ("steam_1", "title", r#"{"title":"Test Owned 1"}"#),
                ("steam_2", "title", r#"{"title":"Test Owned 2"}"#),
            ],
        );
        let library = Library::open_in_memory().unwrap();

        scan_with_owned(
            &[fake(Platform::Steam, false, &["1"])],
            &library,
            Some(&db),
            None,
        )
        .unwrap();
        let first = install_dirs(&library);
        scan_with_owned(
            &[fake(Platform::Steam, false, &[])],
            &library,
            Some(&db),
            None,
        )
        .unwrap();
        let after_uninstall = install_dirs(&library);
        let outcome = scan(&[fake(Platform::Steam, false, &[])], &library).unwrap();

        let installed = Some("C:\\Games\\1".to_owned());
        assert_eq!(first, [("1".to_owned(), installed), ("2".to_owned(), None)]);
        assert_eq!(
            after_uninstall,
            [("1".to_owned(), None), ("2".to_owned(), None)]
        );
        assert!(!outcome.changed);
        assert_eq!(library.games().unwrap().len(), 2);
    }

    #[test]
    fn unreadable_galaxy_db_warns_on_gog_and_keeps_the_scan() {
        let dir = tempfile::tempdir().unwrap();
        let db = dir.path().join("galaxy-2.0.db");
        std::fs::write(&db, "not a database").unwrap();
        let library = Library::open_in_memory().unwrap();
        let providers = [
            fake(Platform::Steam, false, &["1"]),
            fake(Platform::Gog, false, &[]),
        ];

        let outcome = scan_with_owned(&providers, &library, Some(&db), None).unwrap();

        let gog_error = outcome.stores[1].error.clone().unwrap_or_default();
        assert!(gog_error.contains("GOG Galaxy"));
        assert_eq!(outcome.stores[0].error, None);
        assert_eq!(library.games().unwrap().len(), 1);
    }

    #[test]
    fn unreadable_epic_catalog_warns_on_epic_and_keeps_the_scan() {
        let dir = tempfile::tempdir().unwrap();
        let cache = dir.path().join("catcache.bin");
        std::fs::write(&cache, "not base64!").unwrap();
        let library = Library::open_in_memory().unwrap();
        let providers = [fake(Platform::Steam, false, &["1"])];

        let outcome = scan_with_owned(&providers, &library, None, Some(&cache)).unwrap();

        let epic = outcome.stores.iter().find(|s| s.platform == Platform::Epic);
        let epic_error = epic.and_then(|s| s.error.clone()).unwrap_or_default();
        assert!(epic_error.contains("Epic"));
        assert_eq!(outcome.stores[0].error, None);
        assert_eq!(library.games().unwrap().len(), 1);
    }

    #[test]
    fn all_ok_gives_no_error_for_each_store() {
        let library = Library::open_in_memory().unwrap();
        let providers = [
            fake(Platform::Steam, false, &["1"]),
            fake(Platform::Gog, false, &[]),
        ];

        let outcome = scan(&providers, &library).unwrap();

        assert_eq!(
            outcome.stores.iter().filter(|s| s.error.is_some()).count(),
            0
        );
    }

    #[test]
    fn failing_provider_names_its_store_and_others_still_store() {
        let library = Library::open_in_memory().unwrap();
        let providers = [
            fake(Platform::Epic, true, &[]),
            fake(Platform::Steam, false, &["1"]),
        ];

        let outcome = scan(&providers, &library).unwrap();

        let epic_error = outcome.stores[0].error.clone().unwrap_or_default();
        assert!(epic_error.contains("Epic"));
        assert_eq!(library.games().unwrap().len(), 1);
    }

    #[test]
    fn failing_provider_leaves_stored_rows_installed() {
        let library = Library::open_in_memory().unwrap();
        scan(&[fake(Platform::Epic, false, &["a"])], &library).unwrap();

        scan(&[fake(Platform::Epic, true, &[])], &library).unwrap();

        let games = library.games().unwrap();
        assert_eq!(games[0].install_dir.as_deref(), Some("C:\\Games\\a"));
    }

    #[test]
    fn second_identical_run_reports_no_change() {
        let library = Library::open_in_memory().unwrap();
        let providers = [fake(Platform::Steam, false, &["1"])];
        scan(&providers, &library).unwrap();

        let outcome = scan(&providers, &library).unwrap();

        assert!(!outcome.changed);
    }
}
