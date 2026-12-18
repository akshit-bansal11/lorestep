//! Runs every provider and stores what each found.
use serde::Serialize;

use crate::error::CoreError;
use crate::library::Library;
use crate::platform::Platform;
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
/// and never stops the others. Only a database error returns `Err`.
pub fn scan_all(
    providers: &[Box<dyn Provider>],
    library: &Library,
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

    #[test]
    fn all_ok_gives_no_error_for_each_store() {
        let library = Library::open_in_memory().unwrap();
        let providers = [
            fake(Platform::Steam, false, &["1"]),
            fake(Platform::Gog, false, &[]),
        ];

        let outcome = scan_all(&providers, &library).unwrap();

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

        let outcome = scan_all(&providers, &library).unwrap();

        let epic_error = outcome.stores[0].error.clone().unwrap_or_default();
        assert!(epic_error.contains("Epic"));
        assert_eq!(library.games().unwrap().len(), 1);
    }

    #[test]
    fn failing_provider_leaves_stored_rows_installed() {
        let library = Library::open_in_memory().unwrap();
        scan_all(&[fake(Platform::Epic, false, &["a"])], &library).unwrap();

        scan_all(&[fake(Platform::Epic, true, &[])], &library).unwrap();

        let games = library.games().unwrap();
        assert_eq!(games[0].install_dir.as_deref(), Some("C:\\Games\\a"));
    }

    #[test]
    fn second_identical_run_reports_no_change() {
        let library = Library::open_in_memory().unwrap();
        let providers = [fake(Platform::Steam, false, &["1"])];
        scan_all(&providers, &library).unwrap();

        let outcome = scan_all(&providers, &library).unwrap();

        assert!(!outcome.changed);
    }
}
