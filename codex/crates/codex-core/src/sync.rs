//! Sync with the user's Lorestep library: local changes go up as marks, Lorestep's changes come
//! down by cursor, and each field's newest write wins.
pub mod client;
pub mod marks;
pub mod merge;
pub mod pull;
pub mod timing;

use crate::platform::Platform;

pub use client::{SyncError, SyncOutcome, sync_once};

/// `sync_changes.fields` bit: the rating changed.
pub const FIELD_RATING: i64 = 1;
/// `sync_changes.fields` bit: the hidden flag changed. Lorestep's marks have no field for it yet.
pub const FIELD_HIDDEN: i64 = 2;
/// `sync_changes.fields` bit: a play session (or Steam's own playtime) changed.
pub const FIELD_PLAY: i64 = 4;
/// `sync_changes.fields` bit: the game was added, installed or uninstalled.
pub const FIELD_INSTALLED: i64 = 8;
/// `sync_changes.fields` bit: a hand-made game was renamed. Every mark carries the title.
pub const FIELD_TITLE: i64 = 16;

/// One game with changes Lorestep has not accepted yet, and its current values. A removed
/// hand-made game has `game_id` 0 and `removed` set.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LocalChange {
    pub game_id: i64,
    pub platform: Platform,
    pub platform_id: String,
    pub title: String,
    /// `FIELD_*` bits.
    pub fields: i64,
    /// Epoch ms of the latest change: the mark's `at`.
    pub updated_at: i64,
    pub rating: Option<i64>,
    /// Epoch ms of the last rating change: the rating's own LWW clock, never moved by play.
    pub rating_at: Option<i64>,
    pub installed: bool,
    pub play_minutes: i64,
    /// A hand-made game the user removed.
    pub removed: bool,
}

/// The `sync_state` row. Times are epoch ms.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SyncState {
    /// Where the next pull starts; `None` pulls from the beginning.
    pub cursor: Option<String>,
    pub last_push_at: Option<i64>,
    pub last_pull_at: Option<i64>,
    /// The last failure, safe to show; `None` after a success.
    pub last_error: Option<String>,
}
