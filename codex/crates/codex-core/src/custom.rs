//! Games the user adds by hand: checking what the page sends, and starting them.
use std::collections::HashMap;
use std::ffi::OsStr;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use crate::error::{ProviderError, UserError};
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::Provider;

/// File types Codex will start for the user; the shell decides how (an `.msi` opens its installer).
const EXTENSIONS: [&str; 5] = ["exe", "msi", "lnk", "bat", "url"];
const MAX_TITLE_CHARS: usize = 128;
const MAX_ARGS_CHARS: usize = 2048;

/// The editable fields of a hand-added game, as the page sends and reads them. Empty `args` and
/// `work_dir` mean none and "the file's folder".
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomFields {
    pub title: String,
    pub path: String,
    pub args: String,
    pub work_dir: String,
}

/// `CustomFields` that passed `validate`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ValidCustom {
    pub title: String,
    pub path: PathBuf,
    pub args: Option<String>,
    pub work_dir: PathBuf,
}

fn extension(path: &Path) -> Option<String> {
    path.extension()
        .and_then(OsStr::to_str)
        .map(str::to_ascii_lowercase)
}

pub(crate) fn is_installer(exe: &str) -> bool {
    extension(Path::new(exe)).as_deref() == Some("msi")
}

/// Last change of the cover file in milliseconds since 1970; `None` when it cannot be read.
pub(crate) fn cover_rev(path: &str) -> Option<u64> {
    let modified = std::fs::metadata(path).ok()?.modified().ok()?;
    u64::try_from(modified.duration_since(UNIX_EPOCH).ok()?.as_millis()).ok()
}

/// A full path, an allowed type, and a file that exists now. Checked on add, edit and again at launch.
pub fn check_target(path: &Path) -> Result<(), UserError> {
    if !path.is_absolute() {
        return Err(UserError::GamePathInvalid);
    }
    if !extension(path).is_some_and(|e| EXTENSIONS.contains(&e.as_str())) {
        return Err(UserError::GameTypeNotAllowed);
    }
    if !path.is_file() {
        return Err(UserError::GamePathInvalid);
    }
    Ok(())
}

fn has_control(s: &str) -> bool {
    s.chars().any(char::is_control)
}

/// Trust boundary for add and edit: nothing the page sends is used before it passes here.
pub fn validate(input: &CustomFields) -> Result<ValidCustom, UserError> {
    let title = input.title.trim();
    if title.is_empty() || title.chars().count() > MAX_TITLE_CHARS || has_control(title) {
        return Err(UserError::GameTitleInvalid);
    }
    let path = PathBuf::from(&input.path);
    check_target(&path)?;
    let args = input.args.trim();
    if args.chars().count() > MAX_ARGS_CHARS || has_control(args) {
        return Err(UserError::GameArgsInvalid);
    }
    let dir = input.work_dir.trim();
    let work_dir = if dir.is_empty() {
        path.parent()
            .ok_or(UserError::GamePathInvalid)?
            .to_path_buf()
    } else {
        let dir = PathBuf::from(dir);
        if !dir.is_absolute() || !dir.is_dir() {
            return Err(UserError::GameWorkDirInvalid);
        }
        dir
    };
    Ok(ValidCustom {
        title: title.to_owned(),
        path,
        args: (!args.is_empty()).then(|| args.to_owned()),
        work_dir,
    })
}

/// The file name without its extension: the title the dialog starts with.
pub fn suggested_title(path: &Path) -> String {
    path.file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default()
}

static COUNTER: AtomicU64 = AtomicU64::new(0);

/// A `platform_id` no other row has: the clock in nanoseconds plus a per-run counter. The
/// `(platform, platform_id)` unique index is the backstop.
pub fn new_platform_id() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("{nanos:x}-{n:x}")
}

/// Starts hand-added games. Not in `providers::all()`: it has nothing to scan, and a scan of it
/// would mark every hand-added game not installed.
pub struct CustomProvider;

fn moved_message(game: &Game) -> String {
    format!(
        "{}: the file was moved, deleted or is no longer allowed. Edit the game to choose it again.",
        game.title
    )
}

impl Provider for CustomProvider {
    fn platform(&self) -> Platform {
        Platform::Custom
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        Ok(Vec::new())
    }

    fn launch(&self, game: &Game) -> Result<(), ProviderError> {
        let invalid = || ProviderError::InvalidTarget(moved_message(game));
        let path = game.exe.as_deref().map(Path::new).ok_or_else(invalid)?;
        check_target(path).map_err(|_| invalid())?;
        let work_dir = game
            .work_dir
            .as_deref()
            .map(Path::new)
            .filter(|d| d.is_dir());
        launch::open_exe(path, game.launch_args.as_deref(), work_dir)?;
        Ok(())
    }
}

/// How long a picked file may wait for its add or edit.
pub const PICK_TTL: Duration = Duration::from_secs(10 * 60);

/// Files the user picked in the native dialog, each under a random single-use nonce. The page
/// sends the nonce, never a path, so a compromised page cannot make Codex launch a file the user
/// did not choose.
#[derive(Default)]
pub struct PickStore {
    picks: Mutex<HashMap<String, (PathBuf, Instant)>>,
}

impl PickStore {
    /// Keeps `path` under `nonce`; picks past `PICK_TTL` are dropped on the way.
    pub fn put(&self, nonce: String, path: PathBuf) {
        self.put_at(nonce, path, Instant::now());
    }

    /// The path picked under `nonce`, once: a second call, an unknown or an expired nonce gives `None`.
    pub fn take(&self, nonce: &str) -> Option<PathBuf> {
        self.take_at(nonce, Instant::now())
    }

    fn put_at(&self, nonce: String, path: PathBuf, now: Instant) {
        let mut picks = self.picks.lock().unwrap_or_else(|p| p.into_inner());
        picks.retain(|_, (_, at)| now.saturating_duration_since(*at) < PICK_TTL);
        picks.insert(nonce, (path, now));
    }

    fn take_at(&self, nonce: &str, now: Instant) -> Option<PathBuf> {
        let mut picks = self.picks.lock().unwrap_or_else(|p| p.into_inner());
        let (path, at) = picks.remove(nonce)?;
        (now.saturating_duration_since(at) < PICK_TTL).then_some(path)
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;

    fn fields(path: &Path) -> CustomFields {
        CustomFields {
            title: "  Test Game  ".to_owned(),
            path: path.to_string_lossy().into_owned(),
            args: String::new(),
            work_dir: String::new(),
        }
    }

    fn file(dir: &Path, name: &str) -> PathBuf {
        let path = dir.join(name);
        fs::write(&path, b"x").unwrap();
        path
    }

    #[test]
    fn valid_input_is_trimmed_and_works_in_the_files_folder() {
        let dir = tempfile::tempdir().unwrap();
        let exe = file(dir.path(), "game.exe");
        let mut input = fields(&exe);
        input.args = "  -windowed  ".to_owned();

        let valid = validate(&input).unwrap();

        assert_eq!(valid.title, "Test Game");
        assert_eq!(valid.args.as_deref(), Some("-windowed"));
        assert_eq!(valid.work_dir, dir.path());
        assert_eq!(valid.path, exe);
    }

    #[test]
    fn every_allowed_type_passes_in_any_case() {
        let dir = tempfile::tempdir().unwrap();
        for name in ["a.exe", "b.MSI", "c.Lnk", "d.bat", "e.url"] {
            let path = file(dir.path(), name);
            assert_eq!(check_target(&path), Ok(()), "{name}");
        }
    }

    #[test]
    fn other_types_and_no_extension_are_refused() {
        let dir = tempfile::tempdir().unwrap();
        for name in ["a.dll", "b.txt", "c.ps1", "noext"] {
            let path = file(dir.path(), name);
            assert_eq!(check_target(&path), Err(UserError::GameTypeNotAllowed));
        }
    }

    #[test]
    fn relative_missing_and_folder_paths_are_refused() {
        let dir = tempfile::tempdir().unwrap();
        let folder = dir.path().join("folder.exe");
        fs::create_dir(&folder).unwrap();
        assert_eq!(
            check_target(Path::new("game.exe")),
            Err(UserError::GamePathInvalid)
        );
        assert_eq!(
            check_target(&dir.path().join("missing.exe")),
            Err(UserError::GamePathInvalid)
        );
        assert_eq!(check_target(&folder), Err(UserError::GamePathInvalid));
    }

    #[test]
    fn titles_must_be_short_single_line_and_present() {
        let dir = tempfile::tempdir().unwrap();
        let exe = file(dir.path(), "game.exe");
        for bad in ["", "   ", "two\nlines", &"x".repeat(129)] {
            let mut input = fields(&exe);
            input.title = bad.to_owned();
            assert_eq!(validate(&input), Err(UserError::GameTitleInvalid));
        }
    }

    #[test]
    fn arguments_with_line_breaks_or_too_long_are_refused() {
        let dir = tempfile::tempdir().unwrap();
        let exe = file(dir.path(), "game.exe");
        for bad in ["-a\r\n-b", &"x".repeat(2049)] {
            let mut input = fields(&exe);
            input.args = bad.to_owned();
            assert_eq!(validate(&input), Err(UserError::GameArgsInvalid));
        }
    }

    #[test]
    fn working_folder_must_be_an_existing_full_path() {
        let dir = tempfile::tempdir().unwrap();
        let exe = file(dir.path(), "game.exe");
        let mut input = fields(&exe);
        input.work_dir = dir.path().join("nope").to_string_lossy().into_owned();
        assert_eq!(validate(&input), Err(UserError::GameWorkDirInvalid));
        input.work_dir = "relative".to_owned();
        assert_eq!(validate(&input), Err(UserError::GameWorkDirInvalid));
        input.work_dir = dir.path().to_string_lossy().into_owned();
        assert_eq!(validate(&input).unwrap().work_dir, dir.path());
    }

    #[test]
    fn only_msi_is_an_installer() {
        assert!(is_installer(r"C:\a\setup.MSI"));
        assert!(!is_installer(r"C:\a\setup.exe"));
    }

    #[test]
    fn title_is_the_file_name_without_extension() {
        assert_eq!(
            suggested_title(Path::new(r"C:\Games\Half Life.exe")),
            "Half Life"
        );
    }

    #[test]
    fn platform_ids_do_not_repeat() {
        assert_ne!(new_platform_id(), new_platform_id());
    }

    #[test]
    fn a_pick_is_taken_once() {
        let store = PickStore::default();
        store.put("n1".to_owned(), PathBuf::from(r"C:\g\a.exe"));

        assert_eq!(store.take("n1"), Some(PathBuf::from(r"C:\g\a.exe")));
        assert_eq!(store.take("n1"), None);
        assert_eq!(store.take("never-issued"), None);
    }

    #[test]
    fn a_pick_expires_after_ten_minutes() {
        let store = PickStore::default();
        let start = Instant::now();
        store.put_at("old".to_owned(), PathBuf::from(r"C:\g\a.exe"), start);
        store.put_at("fresh".to_owned(), PathBuf::from(r"C:\g\b.exe"), start);

        let almost = start + PICK_TTL - Duration::from_secs(1);
        assert_eq!(
            store.take_at("fresh", almost),
            Some(PathBuf::from(r"C:\g\b.exe"))
        );
        assert_eq!(store.take_at("old", start + PICK_TTL), None);
    }
}
