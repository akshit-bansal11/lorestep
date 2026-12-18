//! Folders and the folder checklist: reads and writes of `folders` and `folder_games`.
use rusqlite::{Connection, ffi, params};

use super::{Library, lock};
use crate::error::{CoreError, UserError};
use crate::folder::{Folder, FoldersSnapshot, Membership, clean_name};

/// A new folder goes last among its siblings (a NULL parent means top level).
const INSERT_FOLDER: &str = "INSERT INTO folders (parent_id, name, position)
VALUES (?1, ?2, (SELECT COALESCE(MAX(position), 0) + 1 FROM folders WHERE IFNULL(parent_id, 0) = IFNULL(?1, 0)))";

/// Maps the sibling-name unique index failing to a message the user can act on; anything else stays a database error.
fn map_unique(e: rusqlite::Error, name: &str) -> CoreError {
    match e {
        rusqlite::Error::SqliteFailure(f, _)
            if f.extended_code == ffi::SQLITE_CONSTRAINT_UNIQUE =>
        {
            UserError::NameTaken(name.to_owned()).into()
        }
        other => other.into(),
    }
}

fn folder_exists(conn: &Connection, id: i64) -> Result<bool, CoreError> {
    Ok(conn.query_row(
        "SELECT EXISTS (SELECT 1 FROM folders WHERE id = ?1)",
        [id],
        |r| r.get(0),
    )?)
}

fn game_exists(conn: &Connection, id: i64) -> Result<bool, CoreError> {
    Ok(conn.query_row(
        "SELECT EXISTS (SELECT 1 FROM games WHERE id = ?1)",
        [id],
        |r| r.get(0),
    )?)
}

impl Library {
    /// Every folder and every tick. Unbounded by design like `games()` (DB-04, DB-05 noted).
    pub fn folders(&self) -> Result<FoldersSnapshot, CoreError> {
        let conn = lock(&self.conn);
        let folders = conn
            .prepare("SELECT id, parent_id, name, position FROM folders")?
            .query_map([], |r| {
                Ok(Folder {
                    id: r.get(0)?,
                    parent_id: r.get(1)?,
                    name: r.get(2)?,
                    position: r.get(3)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        let memberships = conn
            .prepare("SELECT folder_id, game_id FROM folder_games")?
            .query_map([], |r| {
                Ok(Membership {
                    folder_id: r.get(0)?,
                    game_id: r.get(1)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(FoldersSnapshot {
            folders,
            memberships,
        })
    }

    /// Creates a folder under `parent_id` (top level when `None`) and, when `game_id` is given, ticks that game in it,
    /// all in one transaction. Returns the new id.
    pub fn create_folder(
        &self,
        parent_id: Option<i64>,
        name: &str,
        game_id: Option<i64>,
    ) -> Result<i64, CoreError> {
        let name = clean_name(name)?;
        let mut conn = lock(&self.conn);
        let tx = conn.transaction()?;
        if let Some(p) = parent_id
            && !folder_exists(&tx, p)?
        {
            return Err(UserError::FolderNotFound.into());
        }
        if let Some(g) = game_id
            && !game_exists(&tx, g)?
        {
            return Err(UserError::GameNotFound.into());
        }
        tx.execute(INSERT_FOLDER, params![parent_id, name])
            .map_err(|e| map_unique(e, &name))?;
        let id = tx.last_insert_rowid();
        if let Some(g) = game_id {
            tx.execute(
                "INSERT INTO folder_games (folder_id, game_id) VALUES (?1, ?2)",
                [id, g],
            )?;
        }
        tx.commit()?;
        Ok(id)
    }

    pub fn rename_folder(&self, id: i64, name: &str) -> Result<(), CoreError> {
        let name = clean_name(name)?;
        let conn = lock(&self.conn);
        let changed = conn
            .execute(
                "UPDATE folders SET name = ?2 WHERE id = ?1",
                params![id, name],
            )
            .map_err(|e| map_unique(e, &name))?;
        if changed == 0 {
            return Err(UserError::FolderNotFound.into());
        }
        Ok(())
    }

    /// Dependents (DB-11): child folders by `parent_id` and `folder_games` by `folder_id`;
    /// both are `ON DELETE CASCADE` and `foreign_keys=ON` is set in `init`. Games are never touched.
    pub fn delete_folder(&self, id: i64) -> Result<(), CoreError> {
        let conn = lock(&self.conn);
        if conn.execute("DELETE FROM folders WHERE id = ?1", [id])? == 0 {
            return Err(UserError::FolderNotFound.into());
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::game::FoundGame;
    use crate::platform::Platform;
    use std::path::PathBuf;

    fn lib_with_games(n: usize) -> (Library, Vec<i64>) {
        let lib = Library::open_in_memory().unwrap();
        let found: Vec<FoundGame> = (1..=n)
            .map(|i| FoundGame {
                platform: Platform::Steam,
                platform_id: i.to_string(),
                title: format!("Game {i}"),
                install_dir: PathBuf::from(format!(r"D:\Games\{i}")),
                exe: None,
                launch_args: None,
                work_dir: None,
                size_bytes: None,
            })
            .collect();
        lib.apply_scan(Platform::Steam, &found).unwrap();
        let ids = lib.games().unwrap().iter().map(|g| g.id).collect();
        (lib, ids)
    }

    fn top(lib: &Library, name: &str) -> i64 {
        lib.create_folder(None, name, None).unwrap()
    }

    fn folder(lib: &Library, id: i64) -> Folder {
        lib.folders()
            .unwrap()
            .folders
            .into_iter()
            .find(|f| f.id == id)
            .unwrap()
    }

    fn is_user(r: Result<impl std::fmt::Debug, CoreError>, want: &UserError) -> bool {
        matches!(r, Err(CoreError::User(e)) if &e == want)
    }

    #[test]
    fn top_level_folder_is_created_without_a_parent() {
        let (lib, _) = lib_with_games(0);

        let id = top(&lib, "Playing now");

        let f = folder(&lib, id);
        assert_eq!((f.parent_id, f.name.as_str()), (None, "Playing now"));
    }

    #[test]
    fn sub_folder_is_created_under_its_parent() {
        let (lib, _) = lib_with_games(0);
        let parent = top(&lib, "Playing now");

        let id = lib.create_folder(Some(parent), "Co-op", None).unwrap();

        assert_eq!(folder(&lib, id).parent_id, Some(parent));
    }

    #[test]
    fn positions_count_up_per_sibling_group() {
        let (lib, _) = lib_with_games(0);
        let a = top(&lib, "A");
        let b = top(&lib, "B");
        let first_child = lib.create_folder(Some(a), "X", None).unwrap();

        assert_eq!(folder(&lib, a).position, 1.0);
        assert_eq!(folder(&lib, b).position, 2.0);
        assert_eq!(folder(&lib, first_child).position, 1.0);
    }

    #[test]
    fn same_name_under_two_parents_is_allowed() {
        let (lib, _) = lib_with_games(0);
        let a = top(&lib, "A");
        let b = top(&lib, "B");
        lib.create_folder(Some(a), "Co-op", None).unwrap();

        let second = lib.create_folder(Some(b), "Co-op", None);

        assert!(second.is_ok());
    }

    #[test]
    fn duplicate_top_level_name_is_name_taken_ignoring_case() {
        let (lib, _) = lib_with_games(0);
        top(&lib, "Co-op");

        let exact = lib.create_folder(None, "Co-op", None);
        let folded = lib.create_folder(None, "co-op", None);

        assert!(is_user(exact, &UserError::NameTaken("Co-op".to_owned())));
        assert!(is_user(folded, &UserError::NameTaken("co-op".to_owned())));
    }

    #[test]
    fn missing_parent_is_folder_not_found() {
        let (lib, _) = lib_with_games(0);

        let result = lib.create_folder(Some(99), "X", None);

        assert!(is_user(result, &UserError::FolderNotFound));
    }

    #[test]
    fn create_with_a_game_ticks_it_in_the_same_call() {
        let (lib, ids) = lib_with_games(1);

        let id = lib
            .create_folder(None, "Playing now", Some(ids[0]))
            .unwrap();

        let snap = lib.folders().unwrap();
        assert_eq!(
            snap.memberships,
            vec![Membership {
                folder_id: id,
                game_id: ids[0]
            }]
        );
    }

    #[test]
    fn create_with_a_missing_game_leaves_no_folder_behind() {
        let (lib, _) = lib_with_games(0);

        let result = lib.create_folder(None, "Playing now", Some(99));

        assert!(is_user(result, &UserError::GameNotFound));
        assert!(lib.folders().unwrap().folders.is_empty());
    }

    #[test]
    fn rename_changes_the_name() {
        let (lib, _) = lib_with_games(0);
        let id = top(&lib, "Old");

        lib.rename_folder(id, " New ").unwrap();

        assert_eq!(folder(&lib, id).name, "New");
    }

    #[test]
    fn rename_onto_a_sibling_name_is_name_taken() {
        let (lib, _) = lib_with_games(0);
        top(&lib, "A");
        let b = top(&lib, "B");

        let result = lib.rename_folder(b, "a");

        assert!(is_user(result, &UserError::NameTaken("a".to_owned())));
    }

    #[test]
    fn rename_missing_folder_is_folder_not_found() {
        let (lib, _) = lib_with_games(0);

        let result = lib.rename_folder(99, "X");

        assert!(is_user(result, &UserError::FolderNotFound));
    }

    #[test]
    fn delete_removes_sub_folders_and_ticks_but_keeps_games() {
        let (lib, ids) = lib_with_games(1);
        let parent = top(&lib, "A");
        lib.create_folder(Some(parent), "B", Some(ids[0])).unwrap();
        lib.create_folder(None, "C", Some(ids[0])).unwrap();

        lib.delete_folder(parent).unwrap();

        let snap = lib.folders().unwrap();
        assert_eq!(snap.folders.len(), 1);
        assert_eq!(snap.memberships.len(), 1);
        assert_eq!(lib.games().unwrap().len(), 1);
    }

    #[test]
    fn delete_leaves_no_tick_pointing_at_a_missing_folder() {
        let (lib, ids) = lib_with_games(1);
        let id = lib.create_folder(None, "A", Some(ids[0])).unwrap();

        lib.delete_folder(id).unwrap();

        let orphans: i64 = lock(&lib.conn)
            .query_row(
                "SELECT COUNT(*) FROM folder_games WHERE folder_id NOT IN (SELECT id FROM folders)",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(orphans, 0);
    }

    #[test]
    fn delete_missing_folder_is_folder_not_found() {
        let (lib, _) = lib_with_games(0);

        let result = lib.delete_folder(99);

        assert!(is_user(result, &UserError::FolderNotFound));
    }

    #[test]
    fn game_missing_from_a_scan_keeps_its_folder_tick() {
        let (lib, ids) = lib_with_games(1);
        lib.create_folder(None, "A", Some(ids[0])).unwrap();

        lib.apply_scan(Platform::Steam, &[]).unwrap();

        assert_eq!(lib.folders().unwrap().memberships.len(), 1);
    }

    #[test]
    fn insert_position_subquery_uses_the_sibling_name_index() {
        let (lib, _) = lib_with_games(0);
        let conn = lock(&lib.conn);

        let plan = super::super::query_plan(&conn, INSERT_FOLDER, params![None::<i64>, "x"]);

        assert!(plan.iter().any(|d| d.contains("folders_sibling_name")));
    }
}
