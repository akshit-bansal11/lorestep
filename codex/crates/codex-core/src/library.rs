//! The library database: one SQLite file holding every game Codex knows and its settings.
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use rusqlite::types::Type;
use rusqlite::{Connection, ErrorCode, OptionalExtension, Row, ToSql, ffi, params};

use crate::custom;
use crate::error::{CoreError, UserError};
use crate::game::{FoundGame, Game, OwnedGame};
use crate::platform::Platform;

mod custom_games;
mod folders;
mod info;
mod sessions;
mod sync;

/// Entry n (from 1) moves a database from `user_version` n - 1 to n. Append only; never edit a shipped entry.
const MIGRATIONS: [&str; 7] = [
    include_str!("migrations/001-library.sql"),
    include_str!("migrations/002-folders.sql"),
    include_str!("migrations/003-art.sql"),
    include_str!("migrations/004-sessions.sql"),
    include_str!("migrations/005-custom.sql"),
    include_str!("migrations/006-sync.sql"),
    include_str!("migrations/007-info.sql"),
];
const SCHEMA_VERSION: i64 = MIGRATIONS.len() as i64;

/// The two columns before the last are seconds played: in all (Codex's sessions, or Steam's own figure when
/// larger, since Steam also counts games Codex started), and since local midnight (a session across
/// midnight counts only its part after).
const GAME_COLUMNS: &str = "SELECT id, platform, platform_id, title, install_dir, exe, launch_args, work_dir, size_bytes, user_rating, hidden, cover_url, hero_url,
MAX(COALESCE(steam_playtime_s, 0), (SELECT COALESCE(SUM(ended_at - started_at), 0) FROM sessions WHERE game_id = games.id)),
(SELECT COALESCE(SUM(MAX(0, ended_at - MAX(started_at, (SELECT CAST(strftime('%s', 'now', 'localtime', 'start of day', 'utc') AS INTEGER))))), 0)
 FROM sessions WHERE game_id = games.id),
custom_cover_path
FROM games";

const UPSERT: &str = "INSERT INTO games (platform, platform_id, title, install_dir, exe, launch_args, work_dir, size_bytes)
VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
ON CONFLICT (platform, platform_id) DO UPDATE SET
    title = excluded.title, install_dir = excluded.install_dir, exe = excluded.exe,
    launch_args = excluded.launch_args, work_dir = excluded.work_dir, size_bytes = excluded.size_bytes
WHERE title IS NOT excluded.title OR install_dir IS NOT excluded.install_dir OR exe IS NOT excluded.exe
   OR launch_args IS NOT excluded.launch_args OR work_dir IS NOT excluded.work_dir
   OR size_bytes IS NOT excluded.size_bytes";

/// Adds an owned game as not installed. An existing row only gains a title when it has none,
/// takes each art URL the store gave (a missing one never clears it), and keeps its install data.
const UPSERT_OWNED: &str = "INSERT INTO games (platform, platform_id, title, cover_url, hero_url)
VALUES (?1, ?2, ?3, ?4, ?5)
ON CONFLICT (platform, platform_id) DO UPDATE SET
    title = CASE WHEN games.title = '' THEN excluded.title ELSE games.title END,
    cover_url = COALESCE(excluded.cover_url, games.cover_url),
    hero_url = COALESCE(excluded.hero_url, games.hero_url)
WHERE games.title = ''
   OR games.cover_url IS NOT COALESCE(excluded.cover_url, games.cover_url)
   OR games.hero_url IS NOT COALESCE(excluded.hero_url, games.hero_url)";

/// Marks every game of one platform that the scan did not find as not installed.
const BLANK_MISSING: &str = "UPDATE games SET install_dir = NULL
WHERE platform = ?1 AND install_dir IS NOT NULL AND platform_id NOT IN (SELECT platform_id FROM found)";

pub struct Library {
    conn: Mutex<Connection>,
}

/// A panic while holding the lock leaves SQLite consistent (transactions roll back on drop), so a poisoned lock is safe to reuse.
fn lock(m: &Mutex<Connection>) -> MutexGuard<'_, Connection> {
    m.lock().unwrap_or_else(|p| p.into_inner())
}

fn is_corrupt(e: &CoreError) -> bool {
    matches!(
        e,
        CoreError::Db(rusqlite::Error::SqliteFailure(f, _))
            if matches!(f.code, ErrorCode::NotADatabase | ErrorCode::DatabaseCorrupt)
    )
}

/// Paths become text lossily: a non-UTF-8 path is not launchable from the UI anyway.
fn path_text(p: &Path) -> String {
    p.to_string_lossy().into_owned()
}

fn io_err(path: &Path, source: std::io::Error) -> CoreError {
    CoreError::Io {
        path: path.to_path_buf(),
        source,
    }
}

/// Sets pragmas, checks integrity and version, runs every pending migration.
fn init(mut conn: Connection) -> Result<Connection, CoreError> {
    conn.busy_timeout(Duration::from_millis(5000))?;
    conn.query_row("PRAGMA journal_mode=WAL", [], |_| Ok(()))?;
    conn.execute_batch("PRAGMA foreign_keys=ON;")?;
    let check: String = conn.query_row("PRAGMA quick_check", [], |r| r.get(0))?;
    if check != "ok" {
        let corrupt = ffi::Error::new(ffi::SQLITE_CORRUPT);
        return Err(rusqlite::Error::SqliteFailure(corrupt, Some(check)).into());
    }
    let version: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if version > SCHEMA_VERSION {
        return Err(CoreError::DbTooNew(version));
    }
    // Each migration and its version bump commit together: a failure rolls back both.
    for (n, sql) in (1_i64..).zip(MIGRATIONS) {
        if n <= version {
            continue;
        }
        let tx = conn.transaction()?;
        tx.execute_batch(sql)?;
        tx.pragma_update(None, "user_version", n)?;
        tx.commit()?;
    }
    Ok(conn)
}

fn open_file(path: &Path) -> Result<Connection, CoreError> {
    init(Connection::open(path)?)
}

/// Moves a damaged file aside as `library.db.corrupt-<unix seconds>`.
fn quarantine(path: &Path) -> Result<(), CoreError> {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs());
    let mut target = path.as_os_str().to_owned();
    target.push(format!(".corrupt-{secs}"));
    fs::rename(path, PathBuf::from(&target)).map_err(|e| io_err(path, e))?;
    // A stale -wal or -shm beside a fresh database would be replayed into it: move them too.
    for suffix in ["-wal", "-shm"] {
        let mut side = path.as_os_str().to_owned();
        side.push(suffix);
        let mut side_target = target.clone();
        side_target.push(suffix);
        if let Err(e) = fs::rename(&side, &side_target)
            && e.kind() != std::io::ErrorKind::NotFound
        {
            return Err(io_err(Path::new(&side), e));
        }
    }
    Ok(())
}

fn row_to_game(r: &Row<'_>) -> rusqlite::Result<Game> {
    let raw: String = r.get(1)?;
    let platform = Platform::parse(&raw).ok_or_else(|| {
        let msg = format!("unknown platform {raw}");
        rusqlite::Error::FromSqlConversionFailure(1, Type::Text, msg.into())
    })?;
    let exe: Option<String> = r.get(5)?;
    let custom_cover_path: Option<String> = r.get(15)?;
    Ok(Game {
        id: r.get(0)?,
        platform,
        platform_id: r.get(2)?,
        title: r.get(3)?,
        install_dir: r.get(4)?,
        is_installer: platform == Platform::Custom
            && exe.as_deref().is_some_and(custom::is_installer),
        exe,
        launch_args: r.get(6)?,
        work_dir: r.get(7)?,
        size_bytes: r.get(8)?,
        rating: r.get(9)?,
        hidden: r.get(10)?,
        cover_url: r.get(11)?,
        hero_url: r.get(12)?,
        play_minutes_total: r.get::<_, i64>(13)? / 60,
        play_minutes_today: r.get::<_, i64>(14)? / 60,
        custom_cover_rev: custom_cover_path.as_deref().and_then(custom::cover_rev),
        custom_cover_path,
    })
}

fn game_in(conn: &Connection, id: i64) -> Result<Option<Game>, CoreError> {
    let sql = format!("{GAME_COLUMNS} WHERE id = ?1");
    Ok(conn.query_row(&sql, [id], row_to_game).optional()?)
}

/// The `detail` column of `EXPLAIN QUERY PLAN`, for tests that pin an index.
#[cfg(test)]
fn query_plan(conn: &Connection, sql: &str, params: impl rusqlite::Params) -> Vec<String> {
    let mut stmt = conn.prepare(&format!("EXPLAIN QUERY PLAN {sql}")).unwrap();
    stmt.query_map(params, |r| r.get(3))
        .unwrap()
        .collect::<Result<_, _>>()
        .unwrap()
}

impl Library {
    /// Creates the folder, opens (or creates) the file, sets WAL, `busy_timeout` 5000 ms, `foreign_keys=ON`,
    /// runs `PRAGMA quick_check`, runs the migrations above `user_version`.
    /// A file that is not a database or fails the check is renamed to `library.db.corrupt-<unix seconds>` and a fresh one is created.
    /// `user_version` above SCHEMA_VERSION returns `CoreError::DbTooNew`.
    pub fn open(path: &Path) -> Result<Library, CoreError> {
        if let Some(dir) = path.parent() {
            fs::create_dir_all(dir).map_err(|e| io_err(dir, e))?;
        }
        let conn = match open_file(path) {
            Err(e) if is_corrupt(&e) => {
                quarantine(path)?;
                open_file(path)?
            }
            other => other?,
        };
        Ok(Library {
            conn: Mutex::new(conn),
        })
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Library, CoreError> {
        Ok(Library {
            conn: Mutex::new(init(Connection::open_in_memory()?)?),
        })
    }

    /// Every row, unordered (the UI sorts). Unbounded by design: one user's own library, one query at start-up (DB-04/DB-05 noted).
    pub fn games(&self) -> Result<Vec<Game>, CoreError> {
        let conn = lock(&self.conn);
        let mut stmt = conn.prepare(GAME_COLUMNS)?;
        let games = stmt
            .query_map([], row_to_game)?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(games)
    }

    pub fn game(&self, id: i64) -> Result<Option<Game>, CoreError> {
        game_in(&lock(&self.conn), id)
    }

    /// `None` clears the rating; `Some(n)` needs 1 to 10.
    pub fn set_rating(&self, id: i64, rating: Option<i64>) -> Result<Game, CoreError> {
        if rating.is_some_and(|n| !(1..=10).contains(&n)) {
            return Err(UserError::RatingOutOfRange.into());
        }
        self.update_game(
            "UPDATE games SET user_rating = ?2 WHERE id = ?1",
            id,
            rating,
        )
    }

    pub fn set_hidden(&self, id: i64, hidden: bool) -> Result<Game, CoreError> {
        self.update_game("UPDATE games SET hidden = ?2 WHERE id = ?1", id, hidden)
    }

    /// Runs one `UPDATE ... WHERE id = ?1` and re-reads the row under the same lock (the mutex is not re-entrant).
    fn update_game(&self, sql: &str, id: i64, value: impl ToSql) -> Result<Game, CoreError> {
        let conn = lock(&self.conn);
        if conn.execute(sql, params![id, value])? == 0 {
            return Err(UserError::GameNotFound.into());
        }
        game_in(&conn, id)?.ok_or_else(|| UserError::GameNotFound.into())
    }

    /// Stores one provider's successful scan. Returns true when any row was inserted, changed or marked not installed.
    pub fn apply_scan(&self, platform: Platform, found: &[FoundGame]) -> Result<bool, CoreError> {
        // Hand-added games have no store to read: an empty "scan" must never blank their install_dir.
        if platform == Platform::Custom {
            return Ok(false);
        }
        let mut conn = lock(&self.conn);
        let tx = conn.transaction()?;
        tx.execute_batch(
            "CREATE TEMP TABLE IF NOT EXISTS found (platform_id TEXT PRIMARY KEY); DELETE FROM found;",
        )?;
        let mut changed = 0;
        {
            let mut upsert = tx.prepare(UPSERT)?;
            let mut mark = tx.prepare("INSERT OR IGNORE INTO found VALUES (?1)")?;
            for g in found {
                changed += upsert.execute(params![
                    platform.as_str(),
                    g.platform_id,
                    g.title,
                    path_text(&g.install_dir),
                    g.exe.as_deref().map(path_text),
                    g.launch_args,
                    g.work_dir.as_deref().map(path_text),
                    g.size_bytes.and_then(|s| i64::try_from(s).ok()),
                ])?;
                mark.execute([&g.platform_id])?;
            }
        }
        changed += tx.execute(BLANK_MISSING, [platform.as_str()])?;
        tx.commit()?;
        Ok(changed > 0)
    }

    /// Stores owned games: a new one becomes a not-installed row; an existing row keeps its install data,
    /// and its title unless that is empty; art URLs refresh when the store gives one and are never cleared.
    /// Never deletes. Returns the number of rows inserted, retitled or given new art.
    pub fn upsert_owned(&self, games: &[OwnedGame]) -> Result<usize, CoreError> {
        let mut conn = lock(&self.conn);
        let tx = conn.transaction()?;
        let mut changed = 0;
        {
            let mut upsert = tx.prepare(UPSERT_OWNED)?;
            for g in games {
                changed += upsert.execute(params![
                    g.platform.as_str(),
                    g.platform_id,
                    g.title,
                    g.cover_url,
                    g.hero_url,
                ])?;
            }
        }
        tx.commit()?;
        Ok(changed)
    }

    pub fn setting(&self, key: &str) -> Result<Option<String>, CoreError> {
        let conn = lock(&self.conn);
        let value = conn
            .query_row("SELECT value FROM settings WHERE key = ?1", [key], |r| {
                r.get(0)
            })
            .optional()?;
        Ok(value)
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<(), CoreError> {
        let conn = lock(&self.conn);
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?1, ?2)
             ON CONFLICT (key) DO UPDATE SET value = excluded.value",
            [key, value],
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn found(platform_id: &str) -> FoundGame {
        FoundGame {
            platform: Platform::Steam,
            platform_id: platform_id.to_owned(),
            title: format!("Test Game {platform_id}"),
            install_dir: PathBuf::from(format!(r"D:\Games\Test Game {platform_id}")),
            exe: None,
            launch_args: None,
            work_dir: None,
            size_bytes: Some(1024),
        }
    }

    fn by_pid(lib: &Library, platform_id: &str) -> Game {
        lib.games()
            .unwrap()
            .into_iter()
            .find(|g| g.platform_id == platform_id)
            .unwrap()
    }

    fn ids(lib: &Library) -> Vec<i64> {
        let mut ids: Vec<i64> = lib.games().unwrap().iter().map(|g| g.id).collect();
        ids.sort_unstable();
        ids
    }

    #[test]
    fn inserting_two_games_reports_change_and_lists_both() {
        let lib = Library::open_in_memory().unwrap();

        let changed = lib
            .apply_scan(Platform::Steam, &[found("1"), found("2")])
            .unwrap();

        assert!(changed);
        assert_eq!(lib.games().unwrap().len(), 2);
    }

    #[test]
    fn identical_rescan_reports_no_change_and_keeps_ids() {
        let lib = Library::open_in_memory().unwrap();
        let scan = [found("1"), found("2")];
        lib.apply_scan(Platform::Steam, &scan).unwrap();
        let before = ids(&lib);

        let changed = lib.apply_scan(Platform::Steam, &scan).unwrap();

        assert!(!changed);
        assert_eq!(ids(&lib), before);
    }

    #[test]
    fn changed_title_reports_change_and_keeps_id() {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();
        let id = by_pid(&lib, "1").id;
        let renamed = FoundGame {
            title: "Renamed Test Game".to_owned(),
            ..found("1")
        };

        let changed = lib.apply_scan(Platform::Steam, &[renamed]).unwrap();

        assert!(changed);
        assert_eq!(by_pid(&lib, "1").id, id);
    }

    #[test]
    fn missing_game_keeps_row_and_favorite_but_loses_install_dir() {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();
        let id = by_pid(&lib, "1").id;
        lock(&lib.conn)
            .execute("UPDATE games SET favorite = 1 WHERE id = ?1", [id])
            .unwrap();

        let changed = lib.apply_scan(Platform::Steam, &[]).unwrap();

        let game = lib.game(id).unwrap().unwrap();
        let favorite: i64 = lock(&lib.conn)
            .query_row("SELECT favorite FROM games WHERE id = ?1", [id], |r| {
                r.get(0)
            })
            .unwrap();
        assert!(changed);
        assert_eq!(game.install_dir, None);
        assert_eq!(favorite, 1);
    }

    #[test]
    fn reappearing_game_gets_same_id_and_install_dir_back() {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();
        let id = by_pid(&lib, "1").id;
        lib.apply_scan(Platform::Steam, &[]).unwrap();

        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();

        let game = by_pid(&lib, "1");
        assert_eq!(game.id, id);
        assert_eq!(game.install_dir, Some(r"D:\Games\Test Game 1".to_owned()));
    }

    #[test]
    fn scanning_steam_does_not_blank_epic_game() {
        let lib = Library::open_in_memory().unwrap();
        let epic = FoundGame {
            platform: Platform::Epic,
            ..found("ns:item:app")
        };
        lib.apply_scan(Platform::Epic, &[epic]).unwrap();

        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();

        assert!(by_pid(&lib, "ns:item:app").install_dir.is_some());
    }

    fn owned(platform_id: &str, title: &str) -> OwnedGame {
        OwnedGame {
            platform: Platform::Steam,
            platform_id: platform_id.to_owned(),
            title: title.to_owned(),
            cover_url: None,
            hero_url: None,
        }
    }

    #[test]
    fn owned_art_is_set_refreshed_and_never_cleared_and_keeps_install_data() {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();
        let with_art = |cover: &str| OwnedGame {
            cover_url: Some(cover.to_owned()),
            hero_url: Some("https://example.test/hero.jpg".to_owned()),
            ..owned("1", "Test Other Name")
        };

        let first = lib
            .upsert_owned(&[with_art("https://example.test/a.jpg")])
            .unwrap();
        let same = lib
            .upsert_owned(&[with_art("https://example.test/a.jpg")])
            .unwrap();
        let refreshed = lib
            .upsert_owned(&[with_art("https://example.test/b.jpg")])
            .unwrap();
        let without = lib.upsert_owned(&[owned("1", "Test Other Name")]).unwrap();

        let game = by_pid(&lib, "1");
        assert_eq!((first, same, refreshed, without), (1, 0, 1, 0));
        assert_eq!(
            game.cover_url.as_deref(),
            Some("https://example.test/b.jpg")
        );
        assert_eq!(
            game.hero_url.as_deref(),
            Some("https://example.test/hero.jpg")
        );
        assert_eq!(game.title, "Test Game 1");
        assert_eq!(game.install_dir.as_deref(), Some(r"D:\Games\Test Game 1"));
        assert_eq!(game.size_bytes, Some(1024));
    }

    #[test]
    fn owned_game_is_added_not_installed() {
        let lib = Library::open_in_memory().unwrap();

        let changed = lib.upsert_owned(&[owned("2", "Test Owned 2")]).unwrap();

        let game = by_pid(&lib, "2");
        assert_eq!(changed, 1);
        assert_eq!(
            (game.title.as_str(), game.install_dir),
            ("Test Owned 2", None)
        );
    }

    #[test]
    fn owned_game_merges_with_installed_row_and_keeps_its_data() {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();
        let before = by_pid(&lib, "1");

        let changed = lib.upsert_owned(&[owned("1", "Test Other Name")]).unwrap();

        assert_eq!(changed, 0);
        assert_eq!(lib.games().unwrap(), [before]);
    }

    #[test]
    fn owned_game_fills_an_empty_title_only() {
        let lib = Library::open_in_memory().unwrap();
        let untitled = FoundGame {
            title: String::new(),
            ..found("1")
        };
        lib.apply_scan(Platform::Steam, &[untitled]).unwrap();

        let changed = lib.upsert_owned(&[owned("1", "Test Owned 1")]).unwrap();

        let game = by_pid(&lib, "1");
        assert_eq!(changed, 1);
        assert_eq!(game.title, "Test Owned 1");
        assert!(game.install_dir.is_some());
    }

    #[test]
    fn blank_out_update_searches_the_index() {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(Platform::Steam, &[]).unwrap();
        let conn = lock(&lib.conn);
        let mut stmt = conn
            .prepare(&format!("EXPLAIN QUERY PLAN {BLANK_MISSING}"))
            .unwrap();

        let details: Vec<String> = stmt
            .query_map(["steam"], |r| r.get(3))
            .unwrap()
            .collect::<Result<_, _>>()
            .unwrap();

        assert!(details.iter().any(|d| d.starts_with("SEARCH games")));
        assert!(!details.iter().any(|d| d.starts_with("SCAN games")));
    }

    #[test]
    fn setting_round_trips_and_unset_key_is_none() {
        let lib = Library::open_in_memory().unwrap();

        lib.set_setting("view", "grid").unwrap();

        assert_eq!(lib.setting("view").unwrap(), Some("grid".to_owned()));
        assert_eq!(lib.setting("unset").unwrap(), None);
    }

    #[test]
    fn reopened_file_keeps_its_rows() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        Library::open(&path)
            .unwrap()
            .apply_scan(Platform::Steam, &[found("1")])
            .unwrap();

        let reopened = Library::open(&path).unwrap();

        assert_eq!(reopened.games().unwrap().len(), 1);
    }

    #[test]
    fn non_database_file_is_moved_aside_and_replaced() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        fs::write(&path, "not a database").unwrap();

        let lib = Library::open(&path).unwrap();

        let moved = fs::read_dir(dir.path())
            .unwrap()
            .filter_map(Result::ok)
            .any(|e| e.file_name().to_string_lossy().contains(".corrupt-"));
        assert!(moved);
        assert!(lib.games().unwrap().is_empty());
    }

    #[test]
    fn newer_schema_version_is_refused() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        drop(Library::open(&path).unwrap());
        Connection::open(&path)
            .unwrap()
            .pragma_update(None, "user_version", 99)
            .unwrap();

        let result = Library::open(&path);

        assert!(matches!(result, Err(CoreError::DbTooNew(99))));
    }

    #[test]
    fn fresh_database_is_at_the_latest_version_and_has_folder_tables() {
        let lib = Library::open_in_memory().unwrap();
        let conn = lock(&lib.conn);

        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .unwrap();
        let tables: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master
                 WHERE type = 'table' AND name IN ('folders', 'folder_games')",
                [],
                |r| r.get(0),
            )
            .unwrap();

        assert_eq!(version, SCHEMA_VERSION);
        assert_eq!(tables, 2);
    }

    #[test]
    fn version_1_database_gains_folders_and_keeps_its_games() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("library.db");
        {
            let conn = Connection::open(&path).unwrap();
            conn.execute_batch(MIGRATIONS[0]).unwrap();
            conn.pragma_update(None, "user_version", 1).unwrap();
            conn.execute(
                "INSERT INTO games (platform, platform_id, title, user_rating, hidden)
                 VALUES ('steam', '1', 'Test Game 1', 7, 1)",
                [],
            )
            .unwrap();
        }

        let lib = Library::open(&path).unwrap();

        let conn = lock(&lib.conn);
        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .unwrap();
        let (rating, hidden): (i64, i64) = conn
            .query_row(
                "SELECT user_rating, hidden FROM games WHERE platform_id = '1'",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .unwrap();
        let folders: i64 = conn
            .query_row("SELECT COUNT(*) FROM folders", [], |r| r.get(0))
            .unwrap();
        assert_eq!(version, SCHEMA_VERSION);
        assert_eq!((rating, hidden), (7, 1));
        assert_eq!(folders, 0);
    }

    #[test]
    fn foreign_keys_are_on_after_open() {
        let lib = Library::open_in_memory().unwrap();

        let on: i64 = lock(&lib.conn)
            .query_row("PRAGMA foreign_keys", [], |r| r.get(0))
            .unwrap();

        assert_eq!(on, 1);
    }

    fn lib_with_game() -> (Library, i64) {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();
        let id = by_pid(&lib, "1").id;
        (lib, id)
    }

    #[test]
    fn set_rating_stores_the_value_and_none_clears_it() {
        let (lib, id) = lib_with_game();

        let rated = lib.set_rating(id, Some(7)).unwrap();
        let cleared = lib.set_rating(id, None).unwrap();

        assert_eq!(rated.rating, Some(7));
        assert_eq!(cleared.rating, None);
    }

    #[test]
    fn out_of_range_rating_is_refused_and_changes_nothing() {
        let (lib, id) = lib_with_game();
        lib.set_rating(id, Some(4)).unwrap();

        let low = lib.set_rating(id, Some(0));
        let high = lib.set_rating(id, Some(11));

        assert!(matches!(
            low,
            Err(CoreError::User(UserError::RatingOutOfRange))
        ));
        assert!(matches!(
            high,
            Err(CoreError::User(UserError::RatingOutOfRange))
        ));
        assert_eq!(lib.game(id).unwrap().unwrap().rating, Some(4));
    }

    #[test]
    fn unknown_game_id_is_game_not_found_for_rating_and_hidden() {
        let lib = Library::open_in_memory().unwrap();

        let rating = lib.set_rating(99, Some(3));
        let hidden = lib.set_hidden(99, true);

        assert!(matches!(
            rating,
            Err(CoreError::User(UserError::GameNotFound))
        ));
        assert!(matches!(
            hidden,
            Err(CoreError::User(UserError::GameNotFound))
        ));
    }

    #[test]
    fn set_hidden_toggles_and_games_lists_the_fields() {
        let (lib, id) = lib_with_game();

        let hidden = lib.set_hidden(id, true).unwrap();
        let listed = lib.games().unwrap();
        let shown = lib.set_hidden(id, false).unwrap();

        assert!(hidden.hidden);
        assert!(listed[0].hidden);
        assert!(!shown.hidden);
    }

    #[test]
    fn rescan_and_reappearing_game_keep_rating_and_hidden() {
        let (lib, id) = lib_with_game();
        lib.set_rating(id, Some(9)).unwrap();
        lib.set_hidden(id, true).unwrap();
        let renamed = FoundGame {
            title: "Renamed Test Game".to_owned(),
            ..found("1")
        };

        lib.apply_scan(Platform::Steam, &[renamed]).unwrap();
        lib.apply_scan(Platform::Steam, &[]).unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();

        let game = lib.game(id).unwrap().unwrap();
        assert_eq!((game.rating, game.hidden), (Some(9), true));
    }

    #[test]
    fn hidden_update_searches_by_primary_key() {
        let lib = Library::open_in_memory().unwrap();
        let conn = lock(&lib.conn);

        let plan = query_plan(
            &conn,
            "UPDATE games SET hidden = ?2 WHERE id = ?1",
            params![1, 1],
        );

        assert!(plan.iter().any(|d| d.starts_with("SEARCH games")));
    }

    #[test]
    fn sibling_names_collide_case_insensitively_at_top_level() {
        let lib = Library::open_in_memory().unwrap();
        let conn = lock(&lib.conn);
        let insert = "INSERT INTO folders (parent_id, name, position) VALUES (NULL, ?1, 1)";
        conn.execute(insert, ["Co-op"]).unwrap();

        let result = conn.execute(insert, ["co-op"]);

        assert!(matches!(
            result,
            Err(rusqlite::Error::SqliteFailure(f, _)) if f.code == ErrorCode::ConstraintViolation
        ));
    }
}
