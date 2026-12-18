//! GOG Galaxy installs: registry entries under `GOG.com\Games`, plus each game's `goggame-<id>.info`.
use std::path::{Component, Path, PathBuf};

use serde_json::Value;

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::Provider;
use crate::registry::{self, Hive};

const GAMES_KEY: &str = r"SOFTWARE\WOW6432Node\GOG.com\Games";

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
    fn non_primary_tool_task_is_never_chosen() {
        let json =
            r#"{"playTasks":[{"type":"FileTask","path":"tools\\Config.exe","category":"tool"}]}"#;
        assert_eq!(build_game(&reg(), Some(json)).unwrap().exe, None);
    }
}
