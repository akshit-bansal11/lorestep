//! Xbox app / Game Pass PC installs: packages the Windows package registry places under `<drive>:\XboxGames\<title>`.
use std::path::{Path, PathBuf};

use crate::error::ProviderError;
use crate::game::{FoundGame, Game};
use crate::launch;
use crate::platform::Platform;
use crate::provider::Provider;
use crate::providers::folder_name;
use crate::providers::xml::xml_attr;
use crate::registry::{self, Hive};

const PACKAGES_KEY: &str = r"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";

pub struct XboxProvider;

/// A package family name is `<name>_<publisher id>`; a full name is `<name>_<version>_<arch>_<resource id>_<publisher id>`.
fn family_name(full_name: &str) -> Option<String> {
    let parts: Vec<&str> = full_name.split('_').collect();
    match parts.as_slice() {
        [name, _, _, _, publisher] if !name.is_empty() && !publisher.is_empty() => {
            Some(format!("{name}_{publisher}"))
        }
        _ => None,
    }
}

fn is_aumid(id: &str) -> bool {
    id.chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | '!'))
}

/// `None` for packages outside `XboxGames`, without a launchable `<Application>` or with an unusable name.
/// The id is the app user model id `<family name>!<app id>`; the title is the game's folder name.
fn build_game(full_name: &str, root: &str, manifest: &str) -> Option<FoundGame> {
    let root = root.trim().trim_end_matches(['\\', '/']);
    let dir = match root.rsplit_once(['\\', '/']) {
        Some((parent, "Content")) => parent,
        _ => root,
    };
    let (parent, title) = dir.rsplit_once(['\\', '/'])?;
    if !folder_name(parent)?.eq_ignore_ascii_case("XboxGames") || title.is_empty() {
        return None;
    }
    let app_id = xml_attr(manifest, "Application", "Id")?;
    let id = format!("{}!{app_id}", family_name(full_name)?);
    is_aumid(&id).then(|| FoundGame {
        platform: Platform::Xbox,
        platform_id: id,
        title: title.to_owned(),
        install_dir: PathBuf::from(dir),
        exe: None,
        launch_args: None,
        work_dir: None,
        size_bytes: None,
    })
}

fn launch_uri(platform_id: &str) -> Option<String> {
    (platform_id.contains('!') && is_aumid(platform_id))
        .then(|| format!(r"shell:AppsFolder\{platform_id}"))
}

impl Provider for XboxProvider {
    fn platform(&self) -> Platform {
        Platform::Xbox
    }

    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError> {
        let names = registry::subkey_names(Hive::CurrentUser, PACKAGES_KEY)
            .map_err(|e| ProviderError::registry(PACKAGES_KEY, e))?;
        let mut found = Vec::new();
        for name in names {
            let key = format!(r"{PACKAGES_KEY}\{name}");
            let root = registry::read_string(Hive::CurrentUser, &key, "PackageRootFolder")
                .map_err(|e| ProviderError::registry(&key, e))?
                .unwrap_or_default();
            if !root.to_ascii_lowercase().contains(r"\xboxgames\") {
                continue;
            }
            if let Ok(manifest) = std::fs::read_to_string(Path::new(&root).join("appxmanifest.xml"))
            {
                found.extend(build_game(&name, &root, &manifest));
            }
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

    const MANIFEST: &str = include_str!("../../tests/fixtures/xbox/appxmanifest.xml");
    const FULL: &str = "FixturePublisher.FixtureQuest_1.0.0.0_x64__fixtureid123";
    const ROOT: &str = r"D:\XboxGames\Fixture Quest\Content";

    #[test]
    fn xbox_games_package_is_listed_with_its_aumid() {
        let g = build_game(FULL, ROOT, MANIFEST).unwrap();
        assert_eq!(
            g.platform_id,
            "FixturePublisher.FixtureQuest_fixtureid123!Game"
        );
        assert_eq!(g.title, "Fixture Quest");
        assert_eq!(g.install_dir, PathBuf::from(r"D:\XboxGames\Fixture Quest"));
    }

    #[test]
    fn root_without_content_folder_is_accepted() {
        let g = build_game(FULL, r"E:\xboxgames\Fixture Quest", MANIFEST).unwrap();
        assert_eq!(g.title, "Fixture Quest");
    }

    #[test]
    fn package_outside_xboxgames_is_skipped() {
        let root = r"C:\Program Files\WindowsApps\Fixture";
        assert_eq!(build_game(FULL, root, MANIFEST), None);
    }

    #[test]
    fn manifest_without_application_is_skipped() {
        assert_eq!(build_game(FULL, ROOT, "<Package/>"), None);
    }

    #[test]
    fn malformed_full_name_is_skipped() {
        assert_eq!(build_game("Fixture_1.0", ROOT, MANIFEST), None);
    }

    #[test]
    fn launch_uri_opens_the_apps_folder_entry() {
        assert_eq!(
            launch_uri("Fixture.Quest_abc!Game").as_deref(),
            Some(r"shell:AppsFolder\Fixture.Quest_abc!Game")
        );
        assert_eq!(launch_uri("Fixture.Quest_abc"), None);
        assert_eq!(launch_uri(r"x!y\..\z"), None);
    }
}
