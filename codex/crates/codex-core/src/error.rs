//! Errors `codex-core` returns.
use std::io;
use std::path::PathBuf;

use crate::launch::LaunchError;

#[derive(Debug, thiserror::Error)]
pub enum CoreError {
    #[error("the library database failed: {0}")]
    Db(#[from] rusqlite::Error),
    #[error("could not use {path}: {source}")]
    Io { path: PathBuf, source: io::Error },
    #[error("the library was written by a newer Codex (schema {0})")]
    DbTooNew(i64),
    #[error("could not open the file dialog: {0}")]
    Dialog(windows::core::Error),
    #[error("LOCALAPPDATA is not set")]
    NoDataDir,
    #[error("{what} is not valid: {detail}")]
    Parse { what: String, detail: String },
    #[error(transparent)]
    User(#[from] UserError),
}

/// A failure the user can fix; `Display` is safe to show and `code` is stable for the UI.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum UserError {
    #[error("That game is no longer in the library.")]
    GameNotFound,
    #[error("A rating is from 1 (half a star) to 10 (five stars).")]
    RatingOutOfRange,
    #[error("Give the folder a name.")]
    EmptyName,
    #[error("A folder name can have at most 64 characters.")]
    NameTooLong,
    #[error("A folder name cannot contain control characters such as tabs or line breaks.")]
    NameInvalid,
    #[error("A folder named \"{0}\" already exists here.")]
    NameTaken(String),
    #[error("That folder no longer exists.")]
    FolderNotFound,
    #[error("A folder cannot go inside itself or one of its own sub-folders.")]
    Cycle,
    #[error("Give the game a title of up to 128 characters, without line breaks.")]
    GameTitleInvalid,
    #[error("Choose a file that exists, with its full path.")]
    GamePathInvalid,
    #[error("Codex can add .exe, .msi, .lnk, .bat and .url files.")]
    GameTypeNotAllowed,
    #[error("Launch arguments can have at most 2048 characters and no line breaks.")]
    GameArgsInvalid,
    #[error("The working folder must be an existing folder, with its full path.")]
    GameWorkDirInvalid,
    #[error("Only games you added yourself can be edited or removed.")]
    NotCustomGame,
    #[error("A cover can be up to 20 MB.")]
    CoverTooLarge,
    #[error("Choose a PNG, JPG or WebP image.")]
    CoverNotImage,
}

impl UserError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::GameNotFound => "game_not_found",
            Self::RatingOutOfRange => "rating_out_of_range",
            Self::EmptyName => "name_empty",
            Self::NameTooLong => "name_too_long",
            Self::NameInvalid => "name_invalid",
            Self::NameTaken(_) => "name_taken",
            Self::FolderNotFound => "folder_not_found",
            Self::Cycle => "folder_cycle",
            Self::GameTitleInvalid => "game_title_invalid",
            Self::GamePathInvalid => "game_path_invalid",
            Self::GameTypeNotAllowed => "game_type_not_allowed",
            Self::GameArgsInvalid => "game_args_invalid",
            Self::GameWorkDirInvalid => "game_work_dir_invalid",
            Self::NotCustomGame => "not_custom_game",
            Self::CoverTooLarge => "cover_too_large",
            Self::CoverNotImage => "cover_not_image",
        }
    }
}

/// A store reader's failure; one store failing never stops the others.
#[derive(Debug, thiserror::Error)]
pub enum ProviderError {
    #[error("could not read {path}: {source}")]
    Io { path: PathBuf, source: io::Error },
    #[error("could not read the registry key {key}: {source}")]
    Registry { key: String, source: io::Error },
    #[error("{what} is not valid: {detail}")]
    Parse { what: String, detail: String },
    #[error("{0} cannot be started from Codex")]
    NotLaunchable(String),
    #[error(transparent)]
    Launch(#[from] LaunchError),
    #[error("Windows lists no uninstaller for {0} that Codex can run")]
    NoUninstaller(String),
    /// A hand-added game whose file is gone or no longer allowed; the text tells the user what to do.
    #[error("{0}")]
    InvalidTarget(String),
    #[error("this store action is not available yet")]
    Unsupported,
}

impl ProviderError {
    /// Another app's SQLite file that exists but could not be read.
    pub(crate) fn sqlite(path: &std::path::Path, source: rusqlite::Error) -> Self {
        Self::Parse {
            what: path.display().to_string(),
            detail: source.to_string(),
        }
    }

    /// A registry key that exists but could not be read.
    pub(crate) fn registry(key: &str, source: io::Error) -> Self {
        Self::Registry {
            key: key.to_owned(),
            source,
        }
    }
}
