//! The stores Codex reads.
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Platform {
    Steam,
    Epic,
    Gog,
}

impl Platform {
    /// Every store M1 reads, in sidebar order.
    pub const ALL: [Platform; 3] = [Platform::Steam, Platform::Epic, Platform::Gog];

    /// The value stored in `games.platform` and sent to the UI.
    pub fn as_str(self) -> &'static str {
        match self {
            Platform::Steam => "steam",
            Platform::Epic => "epic",
            Platform::Gog => "gog",
        }
    }

    /// Inverse of `as_str`; `None` for anything else.
    pub fn parse(s: &str) -> Option<Platform> {
        match s {
            "steam" => Some(Platform::Steam),
            "epic" => Some(Platform::Epic),
            "gog" => Some(Platform::Gog),
            _ => None,
        }
    }

    /// Display name used in error text: "Steam", "Epic", "GOG".
    pub fn label(self) -> &'static str {
        match self {
            Platform::Steam => "Steam",
            Platform::Epic => "Epic",
            Platform::Gog => "GOG",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_round_trips_every_platform() {
        let parsed = Platform::ALL.map(|p| Platform::parse(p.as_str()));
        assert_eq!(parsed, Platform::ALL.map(Some));
    }

    #[test]
    fn parse_rejects_unknown_name() {
        assert_eq!(Platform::parse("nope"), None);
    }

    #[test]
    fn serde_writes_lowercase_name() {
        let json = serde_json::to_string(&Platform::Gog).unwrap();
        assert_eq!(json, "\"gog\"");
    }
}
