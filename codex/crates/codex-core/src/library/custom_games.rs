//! Hand-added games: the rows with platform `custom`.
use rusqlite::{Connection, params};

use super::{Library, game_in, lock, path_text};
use crate::custom::{self, CustomFields, ValidCustom};
use crate::error::{CoreError, UserError};
use crate::game::Game;
use crate::platform::Platform;

fn custom_row(conn: &Connection, id: i64) -> Result<Game, CoreError> {
    let game = game_in(conn, id)?.ok_or(UserError::GameNotFound)?;
    if game.platform == Platform::Custom {
        Ok(game)
    } else {
        Err(UserError::NotCustomGame.into())
    }
}

fn install_dir(valid: &ValidCustom) -> Option<String> {
    valid.path.parent().map(path_text)
}

impl Library {
    /// Adds a hand-made game. It counts as installed: its `install_dir` is the file's folder.
    pub fn add_custom(&self, input: &CustomFields) -> Result<Game, CoreError> {
        let valid = custom::validate(input)?;
        let conn = lock(&self.conn);
        conn.execute(
            "INSERT INTO games (platform, platform_id, title, install_dir, exe, launch_args, work_dir)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                Platform::Custom.as_str(),
                custom::new_platform_id(),
                valid.title,
                install_dir(&valid),
                path_text(&valid.path),
                valid.args,
                path_text(&valid.work_dir),
            ],
        )?;
        game_in(&conn, conn.last_insert_rowid())?.ok_or_else(|| UserError::GameNotFound.into())
    }

    /// Changes a hand-made game. Rating, hidden, folders and cover stay.
    pub fn update_custom(&self, id: i64, input: &CustomFields) -> Result<Game, CoreError> {
        let valid = custom::validate(input)?;
        let conn = lock(&self.conn);
        custom_row(&conn, id)?;
        conn.execute(
            "UPDATE games SET title = ?2, install_dir = ?3, exe = ?4, launch_args = ?5, work_dir = ?6
             WHERE id = ?1",
            params![
                id,
                valid.title,
                install_dir(&valid),
                path_text(&valid.path),
                valid.args,
                path_text(&valid.work_dir),
            ],
        )?;
        custom_row(&conn, id)
    }

    /// What the edit dialog starts with.
    pub fn custom_fields(&self, id: i64) -> Result<CustomFields, CoreError> {
        let game = custom_row(&lock(&self.conn), id)?;
        Ok(CustomFields {
            title: game.title,
            path: game.exe.unwrap_or_default(),
            args: game.launch_args.unwrap_or_default(),
            work_dir: game.work_dir.unwrap_or_default(),
        })
    }

    /// Deletes the row only (its folder ticks go with it, `ON DELETE CASCADE`); the game's own file is
    /// never touched. Returns the path of the cover copy, for the caller to delete.
    pub fn remove_custom(&self, id: i64) -> Result<Option<String>, CoreError> {
        let conn = lock(&self.conn);
        let game = custom_row(&conn, id)?;
        conn.execute("DELETE FROM games WHERE id = ?1", [id])?;
        Ok(game.custom_cover_path)
    }

    /// Stores (or with `None` clears) the path of the user's cover; works for any game.
    pub fn set_custom_cover(&self, id: i64, path: Option<&str>) -> Result<Game, CoreError> {
        self.update_game(
            "UPDATE games SET custom_cover_path = ?2 WHERE id = ?1",
            id,
            path,
        )
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::{Path, PathBuf};

    use super::*;
    use crate::game::FoundGame;
    use crate::provider::Provider;

    fn exe(dir: &Path, name: &str) -> PathBuf {
        let path = dir.join(name);
        fs::write(&path, b"x").unwrap();
        path
    }

    fn fields(path: &Path, title: &str) -> CustomFields {
        CustomFields {
            title: title.to_owned(),
            path: path.to_string_lossy().into_owned(),
            args: "-fast".to_owned(),
            work_dir: String::new(),
        }
    }

    struct Fake;

    impl Provider for Fake {
        fn platform(&self) -> Platform {
            Platform::Steam
        }
        fn scan(&self) -> Result<Vec<FoundGame>, crate::error::ProviderError> {
            Ok(Vec::new())
        }
        fn launch(&self, _: &Game) -> Result<(), crate::error::ProviderError> {
            Ok(())
        }
    }

    #[test]
    fn added_game_is_installed_custom_and_keeps_its_fields() {
        let dir = tempfile::tempdir().unwrap();
        let path = exe(dir.path(), "a.exe");
        let lib = Library::open_in_memory().unwrap();

        let game = lib.add_custom(&fields(&path, "Mine")).unwrap();

        assert_eq!(game.platform, Platform::Custom);
        assert_eq!(game.install_dir.as_deref(), dir.path().to_str());
        assert_eq!(game.exe.as_deref(), path.to_str());
        assert_eq!(game.launch_args.as_deref(), Some("-fast"));
        assert!(!game.is_installer);
    }

    #[test]
    fn msi_is_flagged_as_an_installer() {
        let dir = tempfile::tempdir().unwrap();
        let lib = Library::open_in_memory().unwrap();

        let game = lib
            .add_custom(&fields(&exe(dir.path(), "setup.msi"), "Setup"))
            .unwrap();

        assert!(game.is_installer);
    }

    #[test]
    fn invalid_input_adds_nothing() {
        let lib = Library::open_in_memory().unwrap();

        let result = lib.add_custom(&fields(Path::new(r"C:\no\such\a.exe"), "Mine"));

        assert!(matches!(
            result,
            Err(CoreError::User(UserError::GamePathInvalid))
        ));
        assert!(lib.games().unwrap().is_empty());
    }

    #[test]
    fn edit_keeps_rating_and_cover() {
        let dir = tempfile::tempdir().unwrap();
        let lib = Library::open_in_memory().unwrap();
        let id = lib
            .add_custom(&fields(&exe(dir.path(), "a.exe"), "Mine"))
            .unwrap()
            .id;
        lib.set_rating(id, Some(8)).unwrap();
        lib.set_custom_cover(id, Some(r"C:\covers\1.png")).unwrap();

        let game = lib
            .update_custom(id, &fields(&exe(dir.path(), "b.bat"), "Renamed"))
            .unwrap();

        assert_eq!(game.title, "Renamed");
        assert_eq!(game.rating, Some(8));
        assert_eq!(game.custom_cover_path.as_deref(), Some(r"C:\covers\1.png"));
        assert_eq!(lib.custom_fields(id).unwrap().title, "Renamed");
    }

    #[test]
    fn store_games_cannot_be_edited_or_removed() {
        let lib = Library::open_in_memory().unwrap();
        lib.apply_scan(
            Platform::Steam,
            &[FoundGame {
                platform: Platform::Steam,
                platform_id: "1".to_owned(),
                title: "Store Game".to_owned(),
                install_dir: PathBuf::from(r"D:\Games\One"),
                exe: None,
                launch_args: None,
                work_dir: None,
                size_bytes: None,
            }],
        )
        .unwrap();
        let id = lib.games().unwrap()[0].id;
        let dir = tempfile::tempdir().unwrap();

        let edit = lib.update_custom(id, &fields(&exe(dir.path(), "a.exe"), "X"));
        let remove = lib.remove_custom(id);

        assert!(matches!(
            edit,
            Err(CoreError::User(UserError::NotCustomGame))
        ));
        assert!(matches!(
            remove,
            Err(CoreError::User(UserError::NotCustomGame))
        ));
        assert_eq!(lib.games().unwrap().len(), 1);
    }

    #[test]
    fn remove_deletes_the_row_and_its_ticks_but_not_the_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = exe(dir.path(), "a.exe");
        let lib = Library::open_in_memory().unwrap();
        let id = lib.add_custom(&fields(&path, "Mine")).unwrap().id;
        let folder = lib.create_folder(None, "Mine", Some(id)).unwrap();

        lib.remove_custom(id).unwrap();

        assert!(lib.games().unwrap().is_empty());
        assert!(lib.folders().unwrap().memberships.is_empty());
        assert!(
            lib.folders()
                .unwrap()
                .folders
                .iter()
                .any(|f| f.id == folder)
        );
        assert!(path.exists());
    }

    #[test]
    fn custom_rows_survive_every_kind_of_rescan() {
        let dir = tempfile::tempdir().unwrap();
        let lib = Library::open_in_memory().unwrap();
        let id = lib
            .add_custom(&fields(&exe(dir.path(), "a.exe"), "Mine"))
            .unwrap()
            .id;
        let before = lib.game(id).unwrap().unwrap();

        // A store scan that finds nothing, a scan "of" the custom platform, and the Fake provider's.
        lib.apply_scan(Platform::Steam, &[]).unwrap();
        assert!(!lib.apply_scan(Platform::Custom, &[]).unwrap());
        assert!(crate::custom::CustomProvider.scan().unwrap().is_empty());
        let providers: Vec<Box<dyn Provider>> = vec![Box::new(Fake)];
        let outcome = crate::scan::scan_with_owned(&providers, &lib, None, None).unwrap();

        assert!(outcome.stores.iter().all(|s| s.error.is_none()));
        assert_eq!(lib.game(id).unwrap().unwrap(), before);
    }
}
