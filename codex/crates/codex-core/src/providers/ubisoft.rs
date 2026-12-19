//! Ubisoft Connect installs: one `Launcher\Installs\<id>` registry key per installed game.
use std::path::PathBuf;

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::Provider;
use crate::providers::folder_name;
use crate::registry::{self, Hive};

const INSTALLS_KEY: &str = r"SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs";
const UNINSTALL_KEY: &str = r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall";

pub struct UbisoftProvider;

fn read(key: &str, value: &str) -> Result<String, ProviderError> {
    registry::read_string(Hive::LocalMachine, key, value)
        .map(Option::unwrap_or_default)
        .map_err(|e| ProviderError::registry(key, e))
}

/// `None` for a key with no `InstallDir` (the launcher leaves empty keys behind after an uninstall)
/// or an id that is not a number. The title is the Add/Remove Programs name, else the install folder's name.
fn build_game(id: &str, install_dir: &str, display_name: &str) -> Option<FoundGame> {
    let install_dir = install_dir.trim();
    if install_dir.is_empty() || !is_numeric(id) {
        return None;
    }
    let title = match display_name.trim() {
        "" => folder_name(install_dir)?,
        name => name.to_owned(),
    };
    Some(FoundGame {
        platform: Platform::Ubisoft,
        platform_id: id.to_owned(),
        title,
        install_dir: PathBuf::from(install_dir.replace('/', "\\")),
        exe: None,
        launch_args: None,
        work_dir: None,
        size_bytes: None,
    })
}

fn launch_uri(platform_id: &str) -> Option<String> {
    is_numeric(platform_id).then(|| format!("uplay://launch/{platform_id}/0"))
}

fn is_numeric(id: &str) -> bool {
    !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit())
}

impl Provider for UbisoftProvider {
    fn platform(&self) -> Platform {
        Platform::Ubisoft
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        let ids = registry::subkey_names(Hive::LocalMachine, INSTALLS_KEY)
            .map_err(|e| ProviderError::registry(INSTALLS_KEY, e))?;
        let mut found = Vec::new();
        for id in ids {
            let dir = read(&format!(r"{INSTALLS_KEY}\{id}"), "InstallDir")?;
            let name = read(
                &format!(r"{UNINSTALL_KEY}\Uplay Install {id}"),
                "DisplayName",
            )?;
            found.extend(build_game(&id, &dir, &name));
        }
        Ok(found)
    }

    fn launch(&self, game: &Game) -> Result<(), ProviderError> {
        let uri = launch_uri(&game.platform_id)
            .ok_or_else(|| ProviderError::NotLaunchable(game.title.clone()))?;
        launch::open_uri(&uri)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DIR: &str = "C:/Fixture/Ubisoft/games/Fixture Racer/";

    #[test]
    fn install_with_display_name_is_listed() {
        let g = build_game("9000001", DIR, "Fixture Racer").unwrap();
        assert_eq!(g.platform_id, "9000001");
        assert_eq!(g.title, "Fixture Racer");
        assert_eq!(
            g.install_dir,
            PathBuf::from(r"C:\Fixture\Ubisoft\games\Fixture Racer\")
        );
    }

    #[test]
    fn missing_display_name_falls_back_to_folder_name() {
        assert_eq!(
            build_game("9000001", DIR, "").unwrap().title,
            "Fixture Racer"
        );
    }

    #[test]
    fn key_without_install_dir_is_skipped() {
        assert_eq!(build_game("9000001", "", "Fixture Racer"), None);
    }

    #[test]
    fn non_numeric_id_is_skipped() {
        assert_eq!(build_game("..\\x", DIR, "Fixture Racer"), None);
    }

    #[test]
    fn launch_uri_uses_the_numeric_id() {
        assert_eq!(
            launch_uri("9000001").as_deref(),
            Some("uplay://launch/9000001/0")
        );
    }

    #[test]
    fn launch_uri_rejects_unsafe_id() {
        assert_eq!(launch_uri("1/0?x"), None);
    }
}
