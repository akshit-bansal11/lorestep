//! Sync bookkeeping: the local changes waiting for Lorestep (recorded by the triggers in
//! `006-sync.sql`, in the same transaction as each write) and the one `sync_state` row.
use rusqlite::{OptionalExtension, Row, params};

use super::{Library, lock};
use crate::error::CoreError;
use crate::platform::Platform;
use crate::sync::merge::{LocalGame, RemoteGame, merge};
use crate::sync::{LocalChange, SyncState};

/// The local row and unsent changes a pulled entry lands on.
const LOCAL_FOR_REMOTE: &str =
    "SELECT g.id, g.user_rating, g.rating_at, g.status, g.status_at, COALESCE(c.fields, 0)
FROM games g LEFT JOIN sync_changes c ON c.game_id = g.id
WHERE g.platform = ?1 AND g.platform_id = ?2";

/// Changed games and removed hand-made games, newest change first (so a recent edit is never
/// stuck behind an old mark Lorestep refuses), with what a mark needs.
/// Playtime is the same figure the library shows (`GAME_COLUMNS`).
const PENDING: &str = "SELECT c.game_id, g.platform, g.platform_id, g.title, c.fields, c.updated_at,
g.user_rating, g.install_dir IS NOT NULL,
MAX(COALESCE(g.steam_playtime_s, 0), (SELECT COALESCE(SUM(ended_at - started_at), 0) FROM sessions WHERE game_id = g.id)) / 60,
g.rating_at, 0
FROM sync_changes c JOIN games g ON g.id = c.game_id
UNION ALL
SELECT 0, 'custom', platform_id, title, 8, removed_at, NULL, 0, 0, NULL, 1 FROM sync_removals
ORDER BY 6 DESC, 1 LIMIT ?1";

/// `None` for a row whose platform this build does not know; it stays queued.
fn row_to_change(r: &Row<'_>) -> rusqlite::Result<Option<LocalChange>> {
    let raw: String = r.get(1)?;
    let Some(platform) = Platform::parse(&raw) else {
        return Ok(None);
    };
    Ok(Some(LocalChange {
        game_id: r.get(0)?,
        platform,
        platform_id: r.get(2)?,
        title: r.get(3)?,
        fields: r.get(4)?,
        updated_at: r.get(5)?,
        rating: r.get(6)?,
        installed: r.get(7)?,
        play_minutes: r.get(8)?,
        rating_at: r.get(9)?,
        removed: r.get(10)?,
    }))
}

impl Library {
    /// Up to `limit` games with changes not yet accepted by Lorestep, newest change first.
    pub fn pending_changes(&self, limit: usize) -> Result<Vec<LocalChange>, CoreError> {
        let conn = lock(&self.conn);
        let mut stmt = conn.prepare(PENDING)?;
        let limit = i64::try_from(limit).unwrap_or(i64::MAX);
        let rows = stmt.query_map([limit], row_to_change)?;
        let mut changes = Vec::new();
        for row in rows {
            changes.extend(row?);
        }
        Ok(changes)
    }

    /// Forgets the changes Lorestep accepted, as `(game_id, updated_at)` pairs from the marks sent.
    /// A game changed again since (a newer `updated_at`) stays queued.
    pub fn clear_changes(&self, accepted: &[(i64, i64)]) -> Result<(), CoreError> {
        let mut conn = lock(&self.conn);
        let tx = conn.transaction()?;
        {
            let mut delete =
                tx.prepare("DELETE FROM sync_changes WHERE game_id = ?1 AND updated_at = ?2")?;
            for (game_id, at) in accepted {
                delete.execute(params![game_id, at])?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    /// Forgets the removals Lorestep accepted, as `(platform_id, removed_at)` pairs from the
    /// marks sent. A game removed again since stays queued.
    pub fn clear_removals(&self, accepted: &[(&str, i64)]) -> Result<(), CoreError> {
        let mut conn = lock(&self.conn);
        let tx = conn.transaction()?;
        {
            let mut delete =
                tx.prepare("DELETE FROM sync_removals WHERE platform_id = ?1 AND removed_at = ?2")?;
            for (platform_id, at) in accepted {
                delete.execute(params![platform_id, at])?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    /// The pull cursor and the last outcome.
    pub fn sync_state(&self) -> Result<SyncState, CoreError> {
        let conn = lock(&self.conn);
        let state = conn
            .query_row(
                "SELECT cursor, last_push_at, last_pull_at, last_error FROM sync_state WHERE id = 1",
                [],
                |r| {
                    Ok(SyncState {
                        cursor: r.get(0)?,
                        last_push_at: r.get(1)?,
                        last_pull_at: r.get(2)?,
                        last_error: r.get(3)?,
                    })
                },
            )
            .optional()?;
        Ok(state.unwrap_or_default())
    }

    /// Records a finished push at `at` (epoch ms) and clears the last error.
    pub fn record_push(&self, at: i64) -> Result<(), CoreError> {
        lock(&self.conn).execute(
            "UPDATE sync_state SET last_push_at = ?1, last_error = NULL WHERE id = 1",
            [at],
        )?;
        Ok(())
    }

    /// Merges pulled entries into the rows they link to (last write wins per field), then moves
    /// the cursor (when `cursor` is given) and the last pull time, all in one transaction. These
    /// writes are not recorded as local changes. Returns how many rows changed.
    pub fn apply_remote(
        &self,
        remote: &[RemoteGame],
        cursor: Option<&str>,
        now: i64,
    ) -> Result<usize, CoreError> {
        let mut conn = lock(&self.conn);
        let tx = conn.transaction()?;
        tx.execute("UPDATE sync_state SET applying = 1 WHERE id = 1", [])?;
        let mut changed = 0;
        {
            let mut find = tx.prepare(LOCAL_FOR_REMOTE)?;
            let mut set_rating =
                tx.prepare("UPDATE games SET user_rating = ?2, rating_at = ?3 WHERE id = ?1")?;
            let mut set_status =
                tx.prepare("UPDATE games SET status = ?2, status_at = ?3 WHERE id = ?1")?;
            let mut drop_change =
                tx.prepare("DELETE FROM sync_changes WHERE game_id = ?1 AND fields & ~?2 = 0")?;
            let mut clear_fields =
                tx.prepare("UPDATE sync_changes SET fields = fields & ~?2 WHERE game_id = ?1")?;
            for r in remote {
                let found = find
                    .query_row(params![r.platform.as_str(), r.platform_id], |row| {
                        Ok((
                            row.get::<_, i64>(0)?,
                            LocalGame {
                                rating: row.get(1)?,
                                rating_at: row.get(2)?,
                                status: row.get(3)?,
                                status_at: row.get(4)?,
                                dirty_fields: row.get(5)?,
                            },
                        ))
                    })
                    .optional()?;
                let Some((id, local)) = found else {
                    continue;
                };
                let m = merge(&local, r);
                if let Some(rating) = &m.rating {
                    set_rating.execute(params![id, rating.value, rating.at])?;
                }
                if let Some(status) = &m.status {
                    set_status.execute(params![id, status.value, status.at])?;
                }
                if m.clear_fields != 0 {
                    drop_change.execute(params![id, m.clear_fields])?;
                    clear_fields.execute(params![id, m.clear_fields])?;
                }
                if m.rating.is_some() || m.status.is_some() {
                    changed += 1;
                }
            }
        }
        tx.execute(
            "UPDATE sync_state SET applying = 0, cursor = COALESCE(?1, cursor), last_pull_at = ?2
             WHERE id = 1",
            params![cursor, now],
        )?;
        tx.commit()?;
        Ok(changed)
    }

    /// Records a failed sync. `message` must be safe to show: never a token or a URL.
    pub fn record_sync_error(&self, message: &str) -> Result<(), CoreError> {
        lock(&self.conn).execute(
            "UPDATE sync_state SET last_error = ?1 WHERE id = 1",
            [message],
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;
    use crate::custom::CustomFields;
    use crate::game::{FoundGame, OwnedGame};
    use crate::sync::merge::Stamped;
    use crate::sync::{FIELD_HIDDEN, FIELD_INSTALLED, FIELD_PLAY, FIELD_RATING, FIELD_TITLE};

    fn found(platform_id: &str) -> FoundGame {
        FoundGame {
            platform: Platform::Steam,
            platform_id: platform_id.to_owned(),
            title: format!("Fixture Game {platform_id}"),
            install_dir: PathBuf::from(format!(r"D:\Fixture\Game {platform_id}")),
            exe: None,
            launch_args: None,
            work_dir: None,
            size_bytes: None,
        }
    }

    fn fresh_game() -> (Library, i64) {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();
        let change = lib.pending_changes(10).unwrap().remove(0);
        lib.clear_changes(&[(change.game_id, change.updated_at)])
            .unwrap();
        (lib, change.game_id)
    }

    #[test]
    fn a_new_game_is_queued_as_installed() {
        let lib = Library::open_in_memory().unwrap();

        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();

        let changes = lib.pending_changes(10).unwrap();
        assert_eq!(changes.len(), 1);
        assert_eq!(changes[0].fields, FIELD_INSTALLED);
        assert!(changes[0].installed);
        assert_eq!(changes[0].title, "Fixture Game 1");
    }

    #[test]
    fn rating_hidden_session_and_install_changes_are_recorded() {
        let (lib, id) = fresh_game();

        lib.set_rating(id, Some(8)).unwrap();
        lib.set_hidden(id, true).unwrap();
        lib.start_session(id, 1_000).unwrap();
        lib.apply_scan(Platform::Steam, &[]).unwrap();

        let change = lib.pending_changes(10).unwrap().remove(0);
        assert_eq!(
            change.fields,
            FIELD_RATING | FIELD_HIDDEN | FIELD_PLAY | FIELD_INSTALLED
        );
        assert_eq!((change.rating, change.installed), (Some(8), false));
    }

    #[test]
    fn an_unchanged_write_records_nothing() {
        let (lib, id) = fresh_game();
        lib.set_rating(id, Some(5)).unwrap();
        let first = lib.pending_changes(10).unwrap().remove(0);
        lib.clear_changes(&[(id, first.updated_at)]).unwrap();

        lib.set_rating(id, Some(5)).unwrap();
        lib.apply_scan(Platform::Steam, &[found("1")]).unwrap();
        lib.upsert_owned(&[OwnedGame {
            platform: Platform::Steam,
            platform_id: "1".to_owned(),
            title: "Other".to_owned(),
            cover_url: None,
            hero_url: None,
        }])
        .unwrap();

        assert!(lib.pending_changes(10).unwrap().is_empty());
    }

    #[test]
    fn a_change_after_the_push_was_built_stays_queued() {
        let (lib, id) = fresh_game();
        lib.set_rating(id, Some(3)).unwrap();
        let sent = lib.pending_changes(10).unwrap().remove(0);

        lib.set_rating(id, Some(4)).unwrap();
        lib.clear_changes(&[(id, sent.updated_at)]).unwrap();

        let left = lib.pending_changes(10).unwrap();
        assert_eq!(left.len(), 1);
        assert!(left[0].updated_at > sent.updated_at);
        assert_eq!(left[0].rating, Some(4));
    }

    fn remote(rating: i64, status: &str, at: i64) -> RemoteGame {
        RemoteGame {
            platform: Platform::Steam,
            platform_id: "1".to_owned(),
            status: Some(Stamped {
                value: Some(status.to_owned()),
                at,
            }),
            rating: Some(Stamped {
                value: Some(rating),
                at,
            }),
        }
    }

    #[test]
    fn pulled_values_apply_without_being_queued_and_move_the_cursor() {
        let (lib, id) = fresh_game();

        let changed = lib
            .apply_remote(&[remote(6, "completed", 5)], Some("c1"), 99)
            .unwrap();

        let status: Option<String> = lock(&lib.conn)
            .query_row("SELECT status FROM games WHERE id = ?1", [id], |r| r.get(0))
            .unwrap();
        let state = lib.sync_state().unwrap();
        assert_eq!(changed, 1);
        assert_eq!(lib.game(id).unwrap().unwrap().rating, Some(6));
        assert_eq!(status.as_deref(), Some("completed"));
        assert!(lib.pending_changes(10).unwrap().is_empty());
        assert_eq!(
            (state.cursor.as_deref(), state.last_pull_at),
            (Some("c1"), Some(99))
        );
        lib.set_rating(id, Some(2)).unwrap();
        assert_eq!(lib.pending_changes(10).unwrap().len(), 1);
    }

    #[test]
    fn a_newer_unsent_local_rating_survives_a_pull_and_an_older_one_loses() {
        let (lib, id) = fresh_game();
        lib.start_session(id, 1_000).unwrap();
        lib.set_rating(id, Some(9)).unwrap();
        let at = lib.pending_changes(10).unwrap()[0].rating_at.unwrap();

        lib.apply_remote(&[remote(3, "planned", at - 1)], None, 1)
            .unwrap();
        let kept = lib.game(id).unwrap().unwrap().rating;
        lib.apply_remote(&[remote(3, "planned", at + 1)], None, 2)
            .unwrap();

        let left = lib.pending_changes(10).unwrap();
        assert_eq!(kept, Some(9));
        assert_eq!(lib.game(id).unwrap().unwrap().rating, Some(3));
        assert_eq!(left[0].fields, FIELD_PLAY);
        assert_eq!(lib.sync_state().unwrap().cursor, None);
    }

    #[test]
    fn play_never_moves_the_rating_clock() {
        let (lib, id) = fresh_game();
        lib.set_rating(id, Some(7)).unwrap();
        let rated = lib.pending_changes(10).unwrap().remove(0);

        lib.start_session(id, 1_000).unwrap();
        let played = lib.pending_changes(10).unwrap().remove(0);

        assert!(rated.rating_at.is_some());
        assert_eq!(played.rating_at, rated.rating_at);
        assert!(played.updated_at > rated.updated_at);
    }

    #[test]
    fn custom_games_sync_add_rename_and_removal_but_not_covers() {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("fixture.exe");
        std::fs::write(&exe, b"x").unwrap();
        let fields = |title: &str| CustomFields {
            title: title.to_owned(),
            path: exe.to_string_lossy().into_owned(),
            args: String::new(),
            work_dir: String::new(),
        };
        let lib = Library::open_in_memory().unwrap();
        let game = lib.add_custom(&fields("Fixture Custom")).unwrap();
        let added = lib.pending_changes(10).unwrap().remove(0);
        lib.clear_changes(&[(game.id, added.updated_at)]).unwrap();

        lib.set_custom_cover(game.id, Some(r"C:\Fixture\cover.png"))
            .unwrap();
        let after_cover = lib.pending_changes(10).unwrap();
        lib.update_custom(game.id, &fields("Fixture Renamed"))
            .unwrap();
        let renamed = lib.pending_changes(10).unwrap().remove(0);
        lib.remove_custom(game.id).unwrap();
        let removed = lib.pending_changes(10).unwrap();
        lib.clear_removals(&[(game.platform_id.as_str(), removed[0].updated_at)])
            .unwrap();

        assert_eq!(added.platform, Platform::Custom);
        assert_eq!(added.platform_id, game.platform_id);
        assert!(after_cover.is_empty());
        assert_eq!(
            (renamed.fields, renamed.title.as_str()),
            (FIELD_TITLE, "Fixture Renamed")
        );
        assert_eq!(removed.len(), 1);
        assert_eq!(
            (removed[0].game_id, removed[0].fields, removed[0].removed),
            (0, FIELD_INSTALLED, true)
        );
        assert!(lib.pending_changes(10).unwrap().is_empty());
    }

    #[test]
    fn sync_state_starts_empty_and_records_outcomes() {
        let lib = Library::open_in_memory().unwrap();
        assert_eq!(lib.sync_state().unwrap(), SyncState::default());

        lib.record_sync_error("Lorestep answered 503.").unwrap();
        lib.record_push(42).unwrap();

        let state = lib.sync_state().unwrap();
        assert_eq!((state.last_push_at, state.last_error), (Some(42), None));
    }
}
