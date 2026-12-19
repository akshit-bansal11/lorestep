//! GOG Galaxy installs: registry entries under `GOG.com\Games`, plus each game's `goggame-<id>.info`.
use std::path::{Component, Path, PathBuf};

use serde_json::Value;

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::{Handoff, Provider};
use crate::registry::{self, Hive};

const GAMES_KEY: &str = r"SOFTWARE\WOW6432Node\GOG.com\Games";
/// GOG's Inno Setup installers register `<gameID>_is1` here, with `UninstallString` pointing at
/// `unins000.exe` (or `unins001.exe`, ...) in the game folder.
const UNINSTALL_KEY: &str = r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall";

pub struct GogProvider;

struct RegistryGame {
    game_id: String,
    name: String,
    path: String,
    depends_on: String,
    exe: String,
    working_dir: String,
    launch_param: String,
}

fn registry_err(key: &str, source: std::io::Error) -> ProviderError {
    ProviderError::Registry {
        key: key.to_owned(),
        source,
    }
}

fn read_registry_games() -> Result<Vec<RegistryGame>, ProviderError> {
    let names = registry::subkey_names(Hive::LocalMachine, GAMES_KEY)
        .map_err(|e| registry_err(GAMES_KEY, e))?;
    names
        .iter()
        .map(|name| {
            let key = format!(r"{GAMES_KEY}\{name}");
            let read = |value: &str| {
                registry::read_string(Hive::LocalMachine, &key, value)
                    .map(Option::unwrap_or_default)
                    .map_err(|e| registry_err(&key, e))
            };
            Ok(RegistryGame {
                game_id: read("gameID")?,
                name: read("gameName")?,
                path: read("path")?,
                depends_on: read("dependsOn")?,
                exe: read("exe")?,
                working_dir: read("workingDir")?,
                launch_param: read("launchParam")?,
            })
        })
        .collect()
}

/// A path relative to the install folder that cannot leave it.
fn clean_relative(rel: &str) -> bool {
    !rel.is_empty()
        && Path::new(rel)
            .components()
            .all(|c| matches!(c, Component::Normal(_)))
}

/// GOG ids are digits; anything else never reaches a URI or a registry path.
fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit())
}

/// Splits an `UninstallString` into (exe, args). Only an `.exe` inside `install_dir` is accepted,
/// so a tampered or unexpected entry never runs something else.
fn uninstaller(command: &str, install_dir: &Path) -> Option<(PathBuf, Option<String>)> {
    let command = command.trim();
    let (exe, args) = match command.strip_prefix('"') {
        Some(rest) => rest.split_once('"')?,
        None => (command, ""),
    };
    let exe = PathBuf::from(exe);
    let folder = install_dir
        .to_string_lossy()
        .trim_end_matches('\\')
        .to_lowercase();
    let inside = exe
        .to_string_lossy()
        .to_lowercase()
        .starts_with(&format!("{folder}\\"));
    let plain = exe
        .components()
        .all(|c| !matches!(c, Component::ParentDir | Component::CurDir));
    let is_exe = exe
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("exe"));
    (!folder.is_empty() && inside && plain && is_exe).then(|| (exe, non_empty(args.trim())))
}

fn non_empty(s: &str) -> Option<String> {
    (!s.is_empty()).then(|| s.to_owned())
}

/// The primary game task of a `.info` file as (exe, args, work dir); `None` when absent or unusable.
fn primary_task(install: &Path, info_json: &str) -> Option<(PathBuf, Option<String>, PathBuf)> {
    let info: Value = serde_json::from_str(info_json).ok()?;
    let task = info.get("playTasks")?.as_array()?.iter().find(|t| {
        t["isPrimary"] == true
            && t["type"] == "FileTask"
            && t.get("category").is_none_or(|c| c == "game")
    })?;
    let rel = task["path"].as_str().filter(|p| clean_relative(p))?;
    let work_dir = task["workingDir"]
        .as_str()
        .filter(|w| clean_relative(w))
        .map_or_else(|| install.to_path_buf(), |w| install.join(w));
    let args = task["arguments"].as_str().and_then(non_empty);
    Some((install.join(rel), args, work_dir))
}

/// `None` for DLC and unusable entries. Registry `exe` wins; the primary task of `info_json` is the fallback.
fn build_game(reg: &RegistryGame, info_json: Option<&str>) -> Option<FoundGame> {
    if !reg.depends_on.is_empty()
        || reg.game_id.is_empty()
        || reg.path.is_empty()
        || reg.name.is_empty()
    {
        return None;
    }
    let install = PathBuf::from(&reg.path);
    let (exe, launch_args, work_dir) = if reg.exe.is_empty() {
        match info_json.and_then(|j| primary_task(&install, j)) {
            Some((exe, args, dir)) => (Some(exe), args, Some(dir)),
            None => (None, None, None),
        }
    } else {
        (
            Some(PathBuf::from(&reg.exe)),
            non_empty(&reg.launch_param),
            non_empty(&reg.working_dir).map(PathBuf::from),
        )
    };
    Some(FoundGame {
        platform: Platform::Gog,
        platform_id: reg.game_id.clone(),
        title: reg.name.clone(),
        install_dir: install,
        exe,
        launch_args,
        work_dir,
        size_bytes: None,
    })
}

impl Provider for GogProvider {
    fn platform(&self) -> Platform {
        Platform::Gog
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        Ok(read_registry_games()?
            .iter()
            .filter_map(|reg| {
                let info = std::fs::read_to_string(
                    Path::new(&reg.path).join(format!("goggame-{}.info", reg.game_id)),
                )
                .ok();
                build_game(reg, info.as_deref())
            })
            .collect())
    }

    fn watch_keys(&self) -> Vec<&'static str> {
        vec![GAMES_KEY]
    }

    fn launch(&self, game: &Game) -> Result<(), ProviderError> {
        let exe = game
            .exe
            .as_deref()
            .ok_or_else(|| ProviderError::NotLaunchable(game.title.clone()))?;
        launch::open_exe(
            Path::new(exe),
            game.launch_args.as_deref(),
            game.work_dir.as_deref().map(Path::new),
        )?;
        Ok(())
    }

    fn install(&self, game: &Game) -> Result<Handoff, ProviderError> {
        if !valid_id(&game.platform_id) {
            return Err(ProviderError::NotLaunchable(game.title.clone()));
        }
        launch::open_uri(&format!("goggalaxy://openGameView/{}", game.platform_id))?;
        Ok(Handoff::Dialog)
    }

    /// Runs the game's own uninstaller from its Windows uninstall entry; it asks before removing anything.
    fn uninstall(&self, game: &Game) -> Result<Handoff, ProviderError> {
        let missing = || ProviderError::NoUninstaller(game.title.clone());
        if !valid_id(&game.platform_id) {
            return Err(missing());
        }
        let key = format!(r"{UNINSTALL_KEY}\{}_is1", game.platform_id);
        let command = registry::read_string(Hive::LocalMachine, &key, "UninstallString")
            .map_err(|e| registry_err(&key, e))?
            .ok_or_else(missing)?;
        let install_dir = game.install_dir.as_deref().ok_or_else(missing)?;
        let (exe, args) = uninstaller(&command, Path::new(install_dir)).ok_or_else(missing)?;
        // No working folder: a process sitting in the game folder would stop it being removed.
        launch::open_exe(&exe, args.as_deref(), None)?;
        Ok(Handoff::Dialog)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TACTICS: &str = include_str!("../../tests/fixtures/gog/goggame-9000001.info");
    const READER: &str = include_str!("../../tests/fixtures/gog/goggame-9000002.info");
    const ROOT: &str = r"C:\Fixture\GOG\Fixture Tactics";

    /// A base game with no registry exe; override fields per test.
    fn reg() -> RegistryGame {
        RegistryGame {
            game_id: "9000001".into(),
            name: "Fixture Tactics".into(),
            path: ROOT.into(),
            depends_on: String::new(),
            exe: String::new(),
            working_dir: String::new(),
            launch_param: String::new(),
        }
    }

    fn info_with_task_path(path: &str) -> String {
        format!(
            r#"{{"playTasks":[{{"isPrimary":true,"type":"FileTask","path":{path:?},"category":"game"}}]}}"#
        )
    }

    #[test]
    fn registry_exe_launches_with_registry_values() {
        let r = RegistryGame {
            exe: format!(r"{ROOT}\Tactics.exe"),
            working_dir: ROOT.into(),
            launch_param: "-fullscreen".into(),
            ..reg()
        };
        let g = build_game(&r, Some(TACTICS)).unwrap();
        assert_eq!(g.exe, Some(PathBuf::from(format!(r"{ROOT}\Tactics.exe"))));
        assert_eq!(g.launch_args.as_deref(), Some("-fullscreen"));
        assert_eq!(g.work_dir, Some(PathBuf::from(ROOT)));
    }

    #[test]
    fn missing_info_file_without_registry_exe_is_listed_not_launchable() {
        let g = build_game(&reg(), None).unwrap();
        assert_eq!((g.exe, g.title.as_str()), (None, "Fixture Tactics"));
    }

    #[test]
    fn missing_info_file_with_registry_exe_is_launchable() {
        let r = RegistryGame {
            exe: format!(r"{ROOT}\Tactics.exe"),
            ..reg()
        };
        assert!(build_game(&r, None).unwrap().exe.is_some());
    }

    #[test]
    fn dlc_entry_is_skipped() {
        let r = RegistryGame {
            depends_on: "9000001".into(),
            ..reg()
        };
        assert_eq!(build_game(&r, Some(TACTICS)), None);
    }

    #[test]
    fn entry_without_path_is_skipped() {
        let r = RegistryGame {
            path: String::new(),
            ..reg()
        };
        assert_eq!(build_game(&r, Some(TACTICS)), None);
    }

    #[test]
    fn primary_task_is_the_fallback_exe() {
        let g = build_game(&reg(), Some(TACTICS)).unwrap();
        assert_eq!(
            g.exe,
            Some(PathBuf::from(format!(r"{ROOT}\bin\Tactics.exe")))
        );
        assert_eq!(g.launch_args.as_deref(), Some("-windowed"));
        assert_eq!(g.work_dir, Some(PathBuf::from(format!(r"{ROOT}\bin"))));
    }

    #[test]
    fn url_only_info_gives_no_exe() {
        let r = RegistryGame {
            game_id: "9000002".into(),
            ..reg()
        };
        assert_eq!(build_game(&r, Some(READER)).unwrap().exe, None);
    }

    #[test]
    fn parent_traversal_task_path_gives_no_exe() {
        let json = info_with_task_path(r"..\..\evil.exe");
        assert_eq!(build_game(&reg(), Some(&json)).unwrap().exe, None);
    }

    #[test]
    fn absolute_task_path_gives_no_exe() {
        let json = info_with_task_path(r"C:\evil.exe");
        assert_eq!(build_game(&reg(), Some(&json)).unwrap().exe, None);
    }

    #[test]
    fn malformed_info_gives_no_exe() {
        assert_eq!(build_game(&reg(), Some("{not json")).unwrap().exe, None);
    }

    #[test]
    fn quoted_uninstaller_inside_the_game_folder_is_accepted() {
        let command = format!(r#""{ROOT}\unins000.exe" /LOG"#);
        assert_eq!(
            uninstaller(&command, Path::new(ROOT)),
            Some((
                PathBuf::from(format!(r"{ROOT}\unins000.exe")),
                Some("/LOG".to_owned())
            ))
        );
    }

    #[test]
    fn uninstaller_folder_match_ignores_case_and_trailing_slash() {
        let command = r#""c:\fixture\gog\fixture tactics\unins001.exe""#;
        let dir = format!(r"{ROOT}\");
        assert!(uninstaller(command, Path::new(&dir)).is_some_and(|(_, args)| args.is_none()));
    }

    #[test]
    fn uninstaller_outside_the_game_folder_is_refused() {
        let command = r#""C:\Windows\System32\cmd.exe" /c del""#;
        assert_eq!(uninstaller(command, Path::new(ROOT)), None);
    }

    #[test]
    fn uninstaller_in_a_sibling_folder_with_the_same_prefix_is_refused() {
        let command = format!(r#""{ROOT} Extra\unins000.exe""#);
        assert_eq!(uninstaller(&command, Path::new(ROOT)), None);
    }

    #[test]
    fn uninstaller_escaping_with_parent_dir_is_refused() {
        let command = format!(r#""{ROOT}\..\..\evil.exe""#);
        assert_eq!(uninstaller(&command, Path::new(ROOT)), None);
    }

    #[test]
    fn uninstaller_that_is_not_an_exe_is_refused() {
        let command = format!(r#""{ROOT}\unins000.bat""#);
        assert_eq!(uninstaller(&command, Path::new(ROOT)), None);
    }

    #[test]
    fn non_digit_ids_are_invalid() {
        assert_eq!(
            [valid_id("9000001"), valid_id("9000001/x"), valid_id("")],
            [true, false, false]
        );
    }

    #[test]
    fn non_primary_tool_task_is_never_chosen() {
        let json =
            r#"{"playTasks":[{"type":"FileTask","path":"tools\\Config.exe","category":"tool"}]}"#;
        assert_eq!(build_game(&reg(), Some(json)).unwrap().exe, None);
    }
}
