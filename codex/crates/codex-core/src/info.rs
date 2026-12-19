//! Lorestep's game info (summary, genres, ratings, requirements) and prices, fetched per store
//! game and cached in the library (`info_cache`, `price_cache`).
use serde::{Deserialize, Serialize};

use crate::auth::form;
use crate::auth::session::Auth;
use crate::net::http::Method;
use crate::platform::Platform;
use crate::sync::SyncError;
use crate::sync::client::{API_BASE, call};

/// Cached info older than this is refreshed (7 days, in ms).
pub const INFO_TTL_MS: i64 = 7 * 24 * 60 * 60 * 1000;
/// Cached prices older than this are refreshed (12 hours, in ms).
pub const PRICE_TTL_MS: i64 = 12 * 60 * 60 * 1000;
/// Games per info or price request.
pub const MAX_KEYS: usize = 50;

/// Ratings and where they come from. Scores are as Lorestep sends them.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InfoRatings {
    #[serde(default)]
    pub critic: Option<f64>,
    #[serde(default)]
    pub user: Option<f64>,
    #[serde(default)]
    pub source: Option<String>,
}

/// Published system requirements per tier, as text (HTML or plain lines).
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InfoRequirements {
    #[serde(default)]
    pub minimum: Option<String>,
    #[serde(default)]
    pub recommended: Option<String>,
}

/// One game's info.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameInfo {
    #[serde(default)]
    pub igdb_id: Option<i64>,
    #[serde(default)]
    pub summary: Option<String>,
    #[serde(default)]
    pub genres: Vec<String>,
    #[serde(default)]
    pub themes: Vec<String>,
    #[serde(default)]
    pub ratings: InfoRatings,
    #[serde(default)]
    pub requirements: Option<InfoRequirements>,
    #[serde(default)]
    pub updated_at: Option<String>,
}

/// One game's price in one currency, in major units.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GamePrice {
    pub currency: String,
    #[serde(default)]
    pub current: Option<f64>,
    #[serde(default)]
    pub regular: Option<f64>,
    #[serde(default)]
    pub historic_low: Option<f64>,
    #[serde(default)]
    pub release_price: Option<f64>,
    /// Where to buy; only an `https://` URL is ever opened.
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub updated_at: Option<String>,
}

/// A game's cached value. `fetched_at` (epoch ms) is `None` when Lorestep was never asked;
/// `value` is `None` then, or when Lorestep had nothing for the game.
#[derive(Debug, Clone, PartialEq)]
pub struct Cached<T> {
    pub game_id: i64,
    /// The game's [`key`].
    pub key: String,
    pub value: Option<T>,
    pub fetched_at: Option<i64>,
}

impl<T> Cached<T> {
    /// True when the value should be fetched (again) at `now`.
    pub fn needs_fetch(&self, now: i64, ttl_ms: i64) -> bool {
        self.fetched_at.is_none_or(|at| is_stale(at, now, ttl_ms))
    }
}

/// An item of an info or price answer: its `key` and the value's own fields.
#[derive(Debug, Deserialize)]
struct Item<T> {
    key: String,
    #[serde(flatten)]
    value: T,
}

#[derive(Debug, Deserialize)]
struct Items<T> {
    items: Vec<Item<T>>,
}

/// The key Lorestep files a store game under: `steam:620`.
pub fn key(platform: Platform, platform_id: &str) -> String {
    format!("{}:{platform_id}", platform.as_str())
}

/// True when something fetched at `fetched_at` is past `ttl_ms` at `now` (all epoch ms).
pub fn is_stale(fetched_at: i64, now: i64, ttl_ms: i64) -> bool {
    now.saturating_sub(fetched_at) >= ttl_ms
}

/// Pairs each asked key with its item; a key Lorestep left out gets `None`. Pure.
fn pair<T>(asked: &[String], items: Vec<Item<T>>) -> Vec<(String, Option<T>)> {
    let mut found: Vec<Option<T>> = asked.iter().map(|_| None).collect();
    for item in items {
        if let Some(i) = asked.iter().position(|k| *k == item.key)
            && let Some(slot) = found.get_mut(i)
        {
            *slot = Some(item.value);
        }
    }
    asked.iter().cloned().zip(found).collect()
}

fn fetch<T: serde::de::DeserializeOwned>(
    auth: &Auth,
    path: &str,
    keys: &[String],
) -> Result<Vec<(String, Option<T>)>, SyncError> {
    // A key with a comma would split in two; Codex's ids never have one.
    let keys: Vec<String> = keys
        .iter()
        .filter(|k| !k.contains(','))
        .take(MAX_KEYS)
        .cloned()
        .collect();
    if keys.is_empty() {
        return Ok(Vec::new());
    }
    let query = form::encode(&[("games", &keys.join(","))]);
    let url = format!("{API_BASE}/games/{path}?{query}");
    let items: Items<T> = call(auth, Method::Get, &url, &[])?;
    Ok(pair(&keys, items.items))
}

/// Info for up to [`MAX_KEYS`] keys (`GET /api/v1/sync/games/info`).
pub fn fetch_info(
    auth: &Auth,
    keys: &[String],
) -> Result<Vec<(String, Option<GameInfo>)>, SyncError> {
    fetch(auth, "info", keys)
}

/// Prices for up to [`MAX_KEYS`] keys (`GET /api/v1/sync/games/prices`).
pub fn fetch_prices(
    auth: &Auth,
    keys: &[String],
) -> Result<Vec<(String, Option<GamePrice>)>, SyncError> {
    fetch(auth, "prices", keys)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::sync::pull::data;

    #[test]
    fn info_items_pair_with_their_keys_and_missing_keys_are_none() {
        let body = serde_json::to_vec(&json!({"data": {"items": [{
            "key": "steam:620", "igdbId": 72, "summary": "A fixture puzzle game.",
            "genres": ["Puzzle"], "themes": ["Science fiction"],
            "ratings": {"critic": 95, "user": 91.5, "source": "igdb"},
            "requirements": {"minimum": "<strong>Memory:</strong> 2 GB RAM"},
            "updatedAt": "2026-12-01T00:00:00.000Z"
        }]}}))
        .unwrap();
        let asked = ["steam:620".to_owned(), "gog:123".to_owned()];

        let items: Items<GameInfo> = data(&body).unwrap();
        let paired = pair(&asked, items.items);

        let info = paired[0].1.clone().unwrap();
        assert_eq!(paired[0].0, "steam:620");
        assert_eq!(info.igdb_id, Some(72));
        assert_eq!(info.ratings.critic, Some(95.0));
        assert_eq!(info.ratings.source.as_deref(), Some("igdb"));
        assert_eq!(
            info.requirements.unwrap().minimum.as_deref(),
            Some("<strong>Memory:</strong> 2 GB RAM")
        );
        assert_eq!(paired[1], ("gog:123".to_owned(), None));
    }

    #[test]
    fn price_items_read_every_field() {
        let body = serde_json::to_vec(&json!({"data": {"items": [{
            "key": "gog:123", "currency": "EUR", "current": 4.99, "regular": 19.99,
            "historicLow": 3.99, "releasePrice": 29.99, "url": "https://example.test/buy",
            "updatedAt": "2026-12-01T00:00:00.000Z"
        }, {"key": "steam:1", "currency": "EUR"}]}}))
        .unwrap();

        let items: Items<GamePrice> = data(&body).unwrap();

        assert_eq!(items.items[0].value.historic_low, Some(3.99));
        assert_eq!(items.items[0].value.release_price, Some(29.99));
        assert_eq!(items.items[1].value.current, None);
    }

    #[test]
    fn keys_and_staleness() {
        assert_eq!(key(Platform::Epic, "ns:item:app"), "epic:ns:item:app");
        assert!(!is_stale(1_000, 1_000 + PRICE_TTL_MS - 1, PRICE_TTL_MS));
        assert!(is_stale(1_000, 1_000 + PRICE_TTL_MS, PRICE_TTL_MS));
        assert!(is_stale(0, i64::MAX, INFO_TTL_MS));
    }
}
