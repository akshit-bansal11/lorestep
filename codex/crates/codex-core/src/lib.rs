//! Lorestep Codex core: store readers, launching and the library database live
//! here, away from the window.

pub mod auth;
mod base64;
pub mod error;
pub mod folder;
pub mod game;
pub mod launch;
pub mod library;
pub mod net;
pub mod owned;
pub mod paths;
pub mod platform;
pub mod provider;
pub mod providers;
pub mod registry;
pub mod scan;
pub mod vdf;

/// The product name, shown in the window's title bar.
pub const APP_NAME: &str = "Lorestep Codex";
