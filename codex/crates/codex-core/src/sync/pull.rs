//! Lorestep's JSON answers (`{data}` or `{error:{code,message}}`) and the pulled page as
//! [`RemoteGame`]s. Pure.
use std::collections::HashSet;

use serde::Deserialize;
use serde::de::DeserializeOwned;

use crate::platform::Platform;
use crate::sync::merge::{RemoteGame, known_rating, known_status, stamp};
use crate::sync::timing::parse_iso_ms;

/// `{ data }` on success, `{ error: { code, message } }` otherwise.
#[derive(Debug, Deserialize)]
struct Envelope<T> {
    data: Option<T>,
    error: Option<ApiError>,
}

/// Lorestep's error body; `message` is written for people and safe to show.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct ApiError {
    pub code: String,
    pub message: String,
}

/// The `data` of a 2xx answer; `None` when the body is not that shape.
pub fn data<T: DeserializeOwned>(body: &[u8]) -> Option<T> {
    serde_json::from_slice::<Envelope<T>>(body).ok()?.data
}

/// The `error` of a non-2xx answer, when it has one.
pub fn error(body: &[u8]) -> Option<ApiError> {
    serde_json::from_slice::<Envelope<serde_json::Value>>(body)
        .ok()?
        .error
}

/// One store link of a pulled entry.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Link {
    platform: String,
    platform_id: String,
}

/// The entry fields Codex reads; the rest are ignored.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Entry {
    kind: String,
    #[serde(default)]
    status: Option<String>,
    #[serde(default)]
    rating: Option<i64>,
    #[serde(default)]
    rating_at: Option<String>,
    #[serde(default)]
    status_at: Option<String>,
    updated_at: String,
}

#[derive(Debug, Deserialize)]
struct Change {
    entry: Entry,
    #[serde(default)]
    links: Vec<Link>,
    #[serde(default)]
    deleted: bool,
}

/// The `data` of `GET /api/v1/sync`.
#[derive(Debug, Deserialize)]
pub struct PullPage {
    changes: Vec<Change>,
    /// The `since` of the next pull; `None` before anything was ever pulled.
    pub cursor: Option<String>,
}

impl PullPage {
    /// How many entries the page held, to tell a full page from the last one.
    pub fn len(&self) -> usize {
        self.changes.len()
    }

    /// True when the page held no entries.
    pub fn is_empty(&self) -> bool {
        self.changes.is_empty()
    }

    /// Every live game entry, once per store link Codex knows, with each field's clock capped
    /// against `now`. A deleted entry changes nothing locally: the stores, not Lorestep, say which
    /// games the user owns. An entry with no local game (a trashed one included) is ignored by
    /// `Library::apply_remote`, which never creates games.
    pub fn games(&self, now: i64) -> Vec<RemoteGame> {
        let mut out = Vec::new();
        for change in &self.changes {
            let entry = &change.entry;
            if change.deleted || entry.kind != "game" {
                continue;
            }
            let Some(updated_at) = parse_iso_ms(&entry.updated_at) else {
                continue;
            };
            // An unreadable clock skips the entry, like an unreadable `updatedAt`.
            let clock = |raw: &Option<String>| raw.as_deref().map(parse_iso_ms);
            let (Some(rating_at), Some(status_at)) = (
                clock(&entry.rating_at).map_or(Some(None), |c| c.map(Some)),
                clock(&entry.status_at).map_or(Some(None), |c| c.map(Some)),
            ) else {
                continue;
            };
            let rating = stamp(entry.rating, rating_at, updated_at, now, known_rating);
            let status = stamp(entry.status.clone(), status_at, updated_at, now, |s| {
                known_status(s)
            });
            for link in &change.links {
                let Some(platform) = Platform::parse(&link.platform) else {
                    continue;
                };
                out.push(RemoteGame {
                    platform,
                    platform_id: link.platform_id.clone(),
                    status: status.clone(),
                    rating: rating.clone(),
                });
            }
        }
        out
    }
}

/// A result of `POST /api/v1/sync/push`: where one mark landed.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PushResult {
    platform: String,
    platform_id: String,
}

/// The `data` of `POST /api/v1/sync/push`.
#[derive(Debug, Deserialize)]
pub struct PushOutcome {
    results: Vec<PushResult>,
}

impl PushOutcome {
    /// The `(platform, platformId)` of every mark Lorestep processed (applied, or skipped as
    /// older than what it holds); those marks are done.
    pub fn accepted(&self) -> HashSet<(&str, &str)> {
        self.results
            .iter()
            .map(|r| (r.platform.as_str(), r.platform_id.as_str()))
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::sync::merge::{MAX_CLOCK_SKEW_MS, Stamped};

    /// A minute after the fixtures' `updatedAt`.
    const NOW: i64 = 1_797_589_290_123;

    fn bytes(v: &serde_json::Value) -> Vec<u8> {
        serde_json::to_vec(v).unwrap()
    }

    fn entry(
        kind: &str,
        status: serde_json::Value,
        rating: serde_json::Value,
    ) -> serde_json::Value {
        json!({
            "id": "00000000-0000-4000-8000-000000000001", "kind": kind, "title": "Fixture Quest",
            "status": status, "shelf": null, "rating": rating, "notes": "", "playMinutes": 30,
            "updatedAt": "2026-12-18T10:20:30.123Z", "statusAt": null
        })
    }

    #[test]
    fn game_entries_become_one_remote_game_per_known_link() {
        let body = bytes(&json!({"data": {"cursor": "c1", "changes": [{
            "entry": entry("game", json!("completed"), json!(8)),
            "deleted": false,
            "links": [
                {"platform": "steam", "platformId": "620", "url": null},
                {"platform": "netflix", "platformId": "x", "url": null},
                {"platform": "gog", "platformId": "123", "url": null}
            ]
        }]}}));

        let page: PullPage = data(&body).unwrap();
        let games = page.games(NOW);

        assert_eq!(page.cursor.as_deref(), Some("c1"));
        assert_eq!(games.len(), 2);
        assert_eq!(
            games[0],
            RemoteGame {
                platform: Platform::Steam,
                platform_id: "620".to_owned(),
                status: Some(Stamped {
                    value: Some("completed".to_owned()),
                    at: 1_797_589_230_123,
                }),
                rating: Some(Stamped {
                    value: Some(8),
                    at: 1_797_589_230_123,
                }),
            }
        );
        assert_eq!(games[1].platform, Platform::Gog);
    }

    #[test]
    fn deleted_other_kinds_and_bad_dates_are_skipped() {
        let link = json!([{"platform": "steam", "platformId": "620", "url": null}]);
        let mut bad_date = entry("game", json!(null), json!(null));
        bad_date["updatedAt"] = json!("yesterday");
        let body = bytes(&json!({"data": {"cursor": "c2", "changes": [
            {"entry": entry("game", json!(null), json!(null)), "deleted": true, "links": link},
            {"entry": entry("movie", json!(null), json!(null)), "deleted": false, "links": link},
            {"entry": bad_date, "deleted": false, "links": link}
        ]}}));

        let page: PullPage = data(&body).unwrap();

        assert_eq!(page.len(), 3);
        assert!(page.games(NOW).is_empty());
    }

    #[test]
    fn a_null_rating_without_rating_at_leaves_the_field_alone() {
        let link = json!([{"platform": "steam", "platformId": "620", "url": null}]);
        let mut cleared = entry("game", json!(null), json!(null));
        cleared["ratingAt"] = json!("2026-12-18T10:20:31.000Z");
        let body = bytes(&json!({"data": {"cursor": "c3", "changes": [
            {"entry": entry("game", json!(null), json!(null)), "deleted": false, "links": link},
            {"entry": cleared, "deleted": false, "links": link}
        ]}}));

        let games = data::<PullPage>(&body).unwrap().games(NOW);

        assert_eq!(
            (games[0].rating.clone(), games[0].status.clone()),
            (None, None)
        );
        assert_eq!(
            games[1].rating,
            Some(Stamped {
                value: None,
                at: 1_797_589_231_000
            })
        );
    }

    #[test]
    fn a_future_clock_is_capped_and_a_bad_one_skips_the_entry() {
        let link = json!([{"platform": "steam", "platformId": "620", "url": null}]);
        let mut future = entry("game", json!(null), json!(9));
        future["ratingAt"] = json!("2099-01-01T00:00:00.000Z");
        let mut bad = entry("game", json!(null), json!(9));
        bad["statusAt"] = json!("soon");
        let body = bytes(&json!({"data": {"cursor": "c4", "changes": [
            {"entry": future, "deleted": false, "links": link},
            {"entry": bad, "deleted": false, "links": link}
        ]}}));

        let games = data::<PullPage>(&body).unwrap().games(NOW);

        assert_eq!(games.len(), 1);
        assert_eq!(
            games[0].rating.as_ref().unwrap().at,
            NOW + MAX_CLOCK_SKEW_MS
        );
    }

    #[test]
    fn an_empty_first_pull_has_no_cursor() {
        let page: PullPage =
            data(&bytes(&json!({"data": {"changes": [], "cursor": null}}))).unwrap();

        assert!(page.is_empty());
        assert_eq!(page.cursor, None);
    }

    #[test]
    fn push_results_name_the_accepted_marks() {
        let body = bytes(&json!({"data": {"applied": 1, "skipped": 1, "results": [
            {"platform": "steam", "platformId": "620", "entryId": "e1", "status": null, "statusAt": null},
            {"platform": "gog", "platformId": "123", "entryId": null, "status": null, "statusAt": null}
        ]}}));

        let outcome: PushOutcome = data(&body).unwrap();
        let accepted = outcome.accepted();

        assert!(accepted.contains(&("steam", "620")));
        assert!(accepted.contains(&("gog", "123")));
        assert_eq!(accepted.len(), 2);
    }

    #[test]
    fn error_bodies_are_read_and_odd_bodies_are_none() {
        let body =
            bytes(&json!({"error": {"code": "invalid_body", "message": "Check each mark."}}));

        assert_eq!(
            error(&body),
            Some(ApiError {
                code: "invalid_body".to_owned(),
                message: "Check each mark.".to_owned()
            })
        );
        assert!(data::<PushOutcome>(&body).is_none());
        assert!(data::<PushOutcome>(b"<html>").is_none());
        assert!(error(b"").is_none());
    }
}
