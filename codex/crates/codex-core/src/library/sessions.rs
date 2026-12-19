//! Play sessions and Steam's own playtime: writes of `sessions` and `games.steam_playtime_s`.
use rusqlite::params;

use super::{Library, lock};
use crate::error::CoreError;

const SET_STEAM_PLAYTIME: &str = "UPDATE games SET steam_playtime_s = ?2
WHERE platform = 'steam' AND platform_id = ?1 AND steam_playtime_s IS NOT ?2";

impl Library {
    /// Opens a session for `game_id` that starts and ends at `now` (unix seconds); returns its id.
    pub fn start_session(&self, game_id: i64, now: i64) -> Result<i64, CoreError> {
        let conn = lock(&self.conn);
        conn.execute(
            "INSERT INTO sessions (game_id, started_at, ended_at) VALUES (?1, ?2, ?2)",
            params![game_id, now],
        )?;
        Ok(conn.last_insert_rowid())
    }

    /// Moves a session's end to `now`; never backwards.
    pub fn extend_session(&self, id: i64, now: i64) -> Result<(), CoreError> {
        lock(&self.conn).execute(
            "UPDATE sessions SET ended_at = MAX(ended_at, ?2) WHERE id = ?1",
            params![id, now],
        )?;
        Ok(())
    }

    /// Stores Steam's own playtime, as (appid, minutes), on the Steam rows that exist. Returns true
    /// when any figure changed.
    pub fn set_steam_playtime(&self, minutes: &[(String, i64)]) -> Result<bool, CoreError> {
        let mut conn = lock(&self.conn);
        let tx = conn.transaction()?;
        let mut changed = 0;
        {
            let mut update = tx.prepare(SET_STEAM_PLAYTIME)?;
            for (appid, m) in minutes {
                changed += update.execute(params![appid, m.saturating_mul(60)])?;
            }
        }
        tx.commit()?;
        Ok(changed > 0)
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    use super::*;
    use crate::game::FoundGame;
    use crate::platform::Platform;

    const DAY: i64 = 86_400;

    fn now() -> i64 {
        let secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_secs();
        i64::try_from(secs).unwrap()
    }

    fn lib_with_steam_game() -> (Library, i64) {
        let lib = Library::open_in_memory().unwrap();
        let game = FoundGame {
            platform: Platform::Steam,
            platform_id: "1000001".to_owned(),
            title: "Fixture Quest".to_owned(),
            install_dir: PathBuf::from(r"C:\Fixture\Steam\steamapps\common\Fixture Quest"),
            exe: None,
            launch_args: None,
            work_dir: None,
            size_bytes: None,
        };
        lib.apply_scan(Platform::Steam, &[game]).unwrap();
        let id = lib.games().unwrap()[0].id;
        (lib, id)
    }

    fn local_midnight(lib: &Library) -> i64 {
        lock(&lib.conn)
            .query_row(
                "SELECT CAST(strftime('%s', 'now', 'localtime', 'start of day', 'utc') AS INTEGER)",
                [],
                |r| r.get(0),
            )
            .unwrap()
    }

    #[test]
    fn a_game_never_played_has_no_playtime() {
        let (lib, id) = lib_with_steam_game();

        let game = lib.game(id).unwrap().unwrap();

        assert_eq!((game.play_minutes_total, game.play_minutes_today), (0, 0));
    }

    #[test]
    fn an_extended_session_counts_in_total_and_today() {
        let (lib, id) = lib_with_steam_game();
        let end = now();
        let start = end - 600;
        let session = lib.start_session(id, start).unwrap();

        lib.extend_session(session, end).unwrap();

        let game = lib.game(id).unwrap().unwrap();
        let today = (end - start.max(local_midnight(&lib))).max(0) / 60;
        assert_eq!(
            (game.play_minutes_total, game.play_minutes_today),
            (10, today)
        );
    }

    #[test]
    fn a_session_three_days_ago_counts_in_total_only() {
        let (lib, id) = lib_with_steam_game();
        let start = now() - 3 * DAY;
        let session = lib.start_session(id, start).unwrap();
        lib.extend_session(session, start + 3600).unwrap();

        let game = lib.game(id).unwrap().unwrap();

        assert_eq!((game.play_minutes_total, game.play_minutes_today), (60, 0));
    }

    #[test]
    fn a_session_across_midnight_counts_only_its_part_after_today() {
        let (lib, id) = lib_with_steam_game();
        let midnight = local_midnight(&lib);
        let session = lib.start_session(id, midnight - 1200).unwrap();
        lib.extend_session(session, midnight + 300).unwrap();

        let game = lib.game(id).unwrap().unwrap();

        assert_eq!((game.play_minutes_total, game.play_minutes_today), (25, 5));
    }

    #[test]
    fn extend_never_moves_the_end_backwards() {
        let (lib, id) = lib_with_steam_game();
        let start = now() - 3 * DAY;
        let session = lib.start_session(id, start).unwrap();
        lib.extend_session(session, start + 600).unwrap();

        lib.extend_session(session, start + 60).unwrap();

        assert_eq!(lib.game(id).unwrap().unwrap().play_minutes_total, 10);
    }

    #[test]
    fn steam_playtime_is_the_total_when_larger_than_sessions() {
        let (lib, id) = lib_with_steam_game();
        let start = now() - 3 * DAY;
        let session = lib.start_session(id, start).unwrap();
        lib.extend_session(session, start + 600).unwrap();

        let changed = lib
            .set_steam_playtime(&[("1000001".to_owned(), 90)])
            .unwrap();
        let unchanged = lib
            .set_steam_playtime(&[("1000001".to_owned(), 90)])
            .unwrap();

        assert_eq!((changed, unchanged), (true, false));
        assert_eq!(lib.game(id).unwrap().unwrap().play_minutes_total, 90);
    }

    #[test]
    fn steam_playtime_for_an_unknown_app_changes_nothing() {
        let (lib, _) = lib_with_steam_game();

        let changed = lib
            .set_steam_playtime(&[("1000099".to_owned(), 30)])
            .unwrap();

        assert!(!changed);
    }
}
