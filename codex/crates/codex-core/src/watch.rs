//! Notices store manifest changes: a cheap fingerprint of every provider's watch folders (the
//! name, size and modified time of each file directly inside) and watch keys (their subkey names),
//! read on a slow poll. Only blocking sleeps; nothing spins.
use std::collections::hash_map::DefaultHasher;
use std::ffi::OsString;
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::Path;
use std::thread;
use std::time::{Duration, SystemTime};

use crate::provider::Provider;
use crate::registry::{self, Hive};

// ponytail: a 30 s poll, not ReadDirectoryChangesW / RegNotifyChangeKeyValue; a finished install
// shows within about 32 s. Move to change notifications if that feels slow.
const POLL: Duration = Duration::from_secs(30);
/// A changed fingerprint must hold still this long, so a store mid-write is read once, finished.
const SETTLE: Duration = Duration::from_secs(2);

fn hash_dir(dir: &Path, hasher: &mut DefaultHasher) {
    let mut files: Vec<(OsString, u64, Option<SystemTime>)> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| {
            let meta = entry.metadata().ok()?;
            meta.is_file()
                .then(|| (entry.file_name(), meta.len(), meta.modified().ok()))
        })
        .collect();
    files.sort();
    dir.hash(hasher);
    files.hash(hasher);
}

/// One number that changes when any provider's manifests do. A folder or key that is missing or
/// unreadable counts as empty.
pub fn fingerprint(providers: &[Box<dyn Provider>]) -> u64 {
    let mut hasher = DefaultHasher::new();
    for provider in providers {
        for dir in provider.watch_paths() {
            hash_dir(&dir, &mut hasher);
        }
        for key in provider.watch_keys() {
            let mut names = registry::subkey_names(Hive::LocalMachine, key).unwrap_or_default();
            names.sort();
            key.hash(&mut hasher);
            names.hash(&mut hasher);
        }
    }
    hasher.finish()
}

/// Never returns: run it on its own thread. Calls `on_change` once each time the fingerprint
/// changes and then holds still for `SETTLE`.
pub fn run(providers: &[Box<dyn Provider>], mut on_change: impl FnMut()) {
    let mut last = fingerprint(providers);
    loop {
        thread::sleep(POLL);
        let mut now = fingerprint(providers);
        if now == last {
            continue;
        }
        loop {
            thread::sleep(SETTLE);
            let next = fingerprint(providers);
            if next == now {
                break;
            }
            now = next;
        }
        last = now;
        on_change();
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;
    use crate::error::ProviderError;
    use crate::game::{FoundGame, Game};
    use crate::platform::Platform;

    struct Watching(PathBuf);

    impl Provider for Watching {
        fn platform(&self) -> Platform {
            Platform::Epic
        }
        fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
            Ok(Vec::new())
        }
        fn launch(&self, _game: &Game) -> Result<(), ProviderError> {
            Ok(())
        }
        fn watch_paths(&self) -> Vec<PathBuf> {
            vec![self.0.clone()]
        }
    }

    fn providers(dir: &Path) -> Vec<Box<dyn Provider>> {
        vec![Box::new(Watching(dir.to_path_buf()))]
    }

    #[test]
    fn unchanged_folder_gives_the_same_fingerprint() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("Fixture.item"), "{}").unwrap();
        let watched = providers(dir.path());

        assert_eq!(fingerprint(&watched), fingerprint(&watched));
    }

    #[test]
    fn new_manifest_changes_the_fingerprint() {
        let dir = tempfile::tempdir().unwrap();
        let watched = providers(dir.path());
        let before = fingerprint(&watched);

        fs::write(dir.path().join("Fixture.item"), "{}").unwrap();

        assert_ne!(fingerprint(&watched), before);
    }

    #[test]
    fn rewritten_manifest_changes_the_fingerprint() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("appmanifest_1000001.acf");
        fs::write(&file, "a").unwrap();
        let watched = providers(dir.path());
        let before = fingerprint(&watched);

        fs::write(&file, "longer").unwrap();

        assert_ne!(fingerprint(&watched), before);
    }

    #[test]
    fn missing_folder_is_not_an_error() {
        let dir = tempfile::tempdir().unwrap();
        let watched = providers(&dir.path().join("absent"));

        assert_eq!(fingerprint(&watched), fingerprint(&watched));
    }
}
