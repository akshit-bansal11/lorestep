//! A game's published requirements against this PC. Verdicts come only from numbers: CPU and
//! GPU are never judged by name, because Codex has no benchmark data to judge them with.

mod parse;
mod verdict;

use serde::Serialize;

use crate::hardware::Hardware;

pub use parse::parse;
pub use verdict::evaluate;

/// Raw requirement text per tier, as a store publishes it (HTML or plain lines).
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct RequirementsText {
    pub minimum: Option<String>,
    pub recommended: Option<String>,
}

/// Where requirement text comes from; M5's game-info cache plugs in here.
pub trait RequirementsSource {
    fn requirements(&self, game_id: i64) -> Option<RequirementsText>;
}

/// Used until a source exists: no game has known requirements.
pub struct NoRequirements;

impl RequirementsSource for NoRequirements {
    fn requirements(&self, _game_id: i64) -> Option<RequirementsText> {
        None
    }
}

/// One tier's figures. Anything the text did not state is `None`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Requirements {
    pub ram_mb: Option<u64>,
    pub vram_mb: Option<u64>,
    pub storage_mb: Option<u64>,
    /// The lowest Windows build the text allows, with the text it came from.
    pub os_build: Option<u32>,
    pub os_text: Option<String>,
    pub directx: Option<u8>,
    pub gpu: Option<String>,
    pub cpu: Option<String>,
}

impl Requirements {
    pub fn is_empty(&self) -> bool {
        *self == Self::default()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PartStatus {
    Pass,
    Fail,
    Unknown,
    /// A model name: shown side by side, never judged.
    Compare,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PartCheck {
    pub part: &'static str,
    pub need: String,
    pub have: String,
    pub status: PartStatus,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Verdict {
    /// Every numeric part that could be checked passed, and at least one was.
    Meets,
    /// A numeric part is below the requirement.
    Below,
    /// No numeric part could be checked.
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct TierCheck {
    pub tier: &'static str,
    pub verdict: Verdict,
    pub parts: Vec<PartCheck>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Overall {
    BelowMinimum,
    MeetsMinimum,
    MeetsRecommended,
    Unknown,
}

/// What `run_check` returns: `needsInfo` when no requirements are known for the game.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "status",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum RunCheck {
    NeedsInfo,
    Ready {
        hardware: Hardware,
        tiers: Vec<TierCheck>,
        overall: Overall,
    },
}
