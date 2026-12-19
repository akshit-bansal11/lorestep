//! The stores Codex reads.
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Platform {
    Steam,
    Epic,
    Gog,
    Ubisoft,
    Ea,
    Battlenet,
    Xbox,
    Amazon,
    Itch,
    /// Games the user added by hand; no store reader, never rescanned.
    Custom,
}

impl Platform {
    /// Every store Codex reads, in sidebar order.
    pub const ALL: [Platform; 10] = [
        Platform::Steam,
        Platform::Epic,
        Platform::Gog,
        Platform::Ubisoft,
        Platform::Ea,
        Platform::Battlenet,
        Platform::Xbox,
        Platform::Amazon,
        Platform::Itch,
        Platform::Custom,
    ];

    /// The value stored in `games.platform` and sent to the UI.
    pub fn as_str(self) -> &'static str {
        match self {
            Platform::Steam => "steam",
            Platform::Epic => "epic",
            Platform::Gog => "gog",
            Platform::Ubisoft => "ubisoft",
            Platform::Ea => "ea",
            Platform::Battlenet => "battlenet",
            Platform::Xbox => "xbox",
            Platform::Amazon => "amazon",
            Platform::Itch => "itch",
            Platform::Custom => "custom",
        }
    }

    /// Inverse of `as_str`; `None` for anything else.
    pub fn parse(s: &str) -> Option<Platform> {
        match s {
            "steam" => Some(Platform::Steam),
            "epic" => Some(Platform::Epic),
            "gog" => Some(Platform::Gog),
            "ubisoft" => Some(Platform::Ubisoft),
            "ea" => Some(Platform::Ea),
            "battlenet" => Some(Platform::Battlenet),
            "xbox" => Some(Platform::Xbox),
            "amazon" => Some(Platform::Amazon),
            "itch" => Some(Platform::Itch),
            "custom" => Some(Platform::Custom),
            _ => None,
        }
    }

    /// Display name used in error text: "Steam", "Epic", "GOG".
    pub fn label(self) -> &'static str {
        match self {
            Platform::Steam => "Steam",
            Platform::Epic => "Epic",
            Platform::Gog => "GOG",
            Platform::Ubisoft => "Ubisoft Connect",
            Platform::Ea => "EA app",
            Platform::Battlenet => "Battle.net",
            Platform::Xbox => "Xbox",
            Platform::Amazon => "Amazon Games",
            Platform::Itch => "itch.io",
            Platform::Custom => "Your games",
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
