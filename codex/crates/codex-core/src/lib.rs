//! Lorestep Codex core: store readers, launching and the library database live
//! here, away from the window.

pub mod auth;
mod base64;
pub mod cover;
pub mod custom;
pub mod error;
pub mod folder;
pub mod game;
pub mod hardware;
pub mod info;
pub mod launch;
pub mod library;
pub mod net;
pub mod owned;
pub mod paths;
pub mod pick;
pub mod platform;
pub mod playtime;
pub mod process;
pub mod provider;
pub mod providers;
pub mod registry;
pub mod requirements;
pub mod scan;
pub mod sessions;
pub mod sync;
pub mod vdf;
pub mod watch;

/// The product name, shown in the window's title bar.
pub const APP_NAME: &str = "Lorestep Codex";
