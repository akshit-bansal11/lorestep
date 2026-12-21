//! Game value types shared by providers, the library and the UI.
use std::path::PathBuf;

use serde::Serialize;

use crate::platform::Platform;

/// What a provider's scan returns: one installed game.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FoundGame {
    pub platform: Platform,
    pub platform_id: String,
    pub title: String,
    pub install_dir: PathBuf,
    /// GOG only; DRM stores launch by URI.
    pub exe: Option<PathBuf>,
    pub launch_args: Option<String>,
    pub work_dir: Option<PathBuf>,
    pub size_bytes: Option<u64>,
}

/// A game the user owns in a store, installed or not; read from a store's library, never from disk.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OwnedGame {
    pub platform: Platform,
    /// Same id the installed-game provider uses (Steam appid, GOG product id), so rows merge.
    pub platform_id: String,
    pub title: String,
    /// Portrait cover, an `https://` URL.
    pub cover_url: Option<String>,
    /// Wide background, an `https://` URL.
    pub hero_url: Option<String>,
}

/// A `games` row as the UI and `Provider::launch` see it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    pub id: i64,
    pub platform: Platform,
    pub platform_id: String,
    pub title: String,
    /// `None` means not installed.
    pub install_dir: Option<String>,
    #[serde(skip)]
    pub exe: Option<String>,
    #[serde(skip)]
    pub launch_args: Option<String>,
    #[serde(skip)]
    pub work_dir: Option<String>,
    pub size_bytes: Option<i64>,
    /// Half stars, 1 to 10; `None` is not rated.
    pub rating: Option<i64>,
    pub hidden: bool,
    /// Portrait store cover, an `https://` URL; `None` when no store gave one.
    pub cover_url: Option<String>,
    /// Wide store background, an `https://` URL; `None` when no store gave one.
    pub hero_url: Option<String>,
    /// Minutes played in all: Codex's sessions, or Steam's own figure when that is larger.
    pub play_minutes_total: i64,
    /// Minutes played since local midnight.
    pub play_minutes_today: i64,
    /// The user's own cover, a file Codex copied into its covers folder; wins over every store cover.
    pub custom_cover_path: Option<String>,
    /// Modification time of that file in milliseconds, so the page reloads a replaced cover.
    pub custom_cover_rev: Option<u64>,
    /// A hand-added `.msi`: its Play button reads "Run installer".
    pub is_installer: bool,
}
