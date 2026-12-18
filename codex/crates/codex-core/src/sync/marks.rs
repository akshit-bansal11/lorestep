//! Local changes as Lorestep push marks (`POST /api/v1/sync/push`), in batches the endpoint
//! accepts. Pure.
use serde::Serialize;

use crate::sync::{FIELD_INSTALLED, FIELD_PLAY, FIELD_RATING, LocalChange};

/// Marks per push request (`SYNC_LIMITS.pushMax`).
pub const MAX_MARKS: usize = 200;
/// The push body cap (`SYNC_LIMITS.pushBytes`).
pub const MAX_BODY_BYTES: usize = 256 * 1024;
/// The longest platform id Lorestep stores (`SYNC_LIMITS.platformId`).
pub const MAX_PLATFORM_ID: usize = 128;
/// The longest title Lorestep reads (`TITLE_CLEAN_MAX`); a longer one is cut to this many chars.
pub const MAX_TITLE_CHARS: usize = 200;
/// `{"marks":[` and `]}`.
const ENVELOPE_BYTES: usize = 12;

/// One game mark. A field left out is never cleared by Lorestep, so only changed ones are sent.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Mark {
    pub kind: &'static str,
    pub platform: &'static str,
    pub platform_id: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rating: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub play_minutes: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub installed: Option<bool>,
    /// Epoch ms of the change: the LWW clock.
    pub at: i64,
}

/// A mark and the `(game_id, updated_at)` that clears it once Lorestep accepts it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Outgoing {
    pub mark: Mark,
    pub clears: (i64, i64),
}

/// The mark for one change; `None` when Lorestep would refuse it (no title, an over-long id), so
/// it stays queued rather than failing the whole batch. A cleared rating is not sent: the mark
/// has no way to clear one.
pub fn mark_for(change: &LocalChange) -> Option<Outgoing> {
    let title: String = change.title.trim().chars().take(MAX_TITLE_CHARS).collect();
    if title.is_empty()
        || change.platform_id.is_empty()
        || change.platform_id.len() > MAX_PLATFORM_ID
        || change.updated_at <= 0
    {
        return None;
    }
    let has = |bit: i64| change.fields & bit != 0;
    let mark = Mark {
        kind: "game",
        platform: change.platform.as_str(),
        platform_id: change.platform_id.clone(),
        title,
        rating: change
            .rating
            .filter(|r| has(FIELD_RATING) && (1..=10).contains(r)),
        play_minutes: has(FIELD_PLAY).then_some(change.play_minutes.max(0)),
        installed: has(FIELD_INSTALLED).then_some(change.installed),
        at: change.updated_at,
    };
    Some(Outgoing {
        mark,
        clears: (change.game_id, change.updated_at),
    })
}

/// Splits marks into push bodies of at most [`MAX_MARKS`] marks and [`MAX_BODY_BYTES`] bytes.
pub fn batches(outgoing: Vec<Outgoing>) -> Vec<Vec<Outgoing>> {
    let mut all = Vec::new();
    let mut batch: Vec<Outgoing> = Vec::new();
    let mut bytes = ENVELOPE_BYTES;
    for item in outgoing {
        // A mark is at most a few KiB (titles are capped), so it always fits an empty batch.
        let size = serde_json::to_vec(&item.mark).map_or(0, |v| v.len()) + 1;
        if !batch.is_empty() && (batch.len() == MAX_MARKS || bytes + size > MAX_BODY_BYTES) {
            all.push(std::mem::take(&mut batch));
            bytes = ENVELOPE_BYTES;
        }
        bytes += size;
        batch.push(item);
    }
    if !batch.is_empty() {
        all.push(batch);
    }
    all
}

/// The push body for one batch.
#[derive(Serialize)]
struct PushBody<'a> {
    marks: Vec<&'a Mark>,
}

/// The JSON body of `POST /api/v1/sync/push`.
pub fn push_body(batch: &[Outgoing]) -> Result<Vec<u8>, serde_json::Error> {
    serde_json::to_vec(&PushBody {
        marks: batch.iter().map(|o| &o.mark).collect(),
    })
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::platform::Platform;
    use crate::sync::FIELD_HIDDEN;

    fn change(fields: i64) -> LocalChange {
        LocalChange {
            game_id: 7,
            platform: Platform::Steam,
            platform_id: "620".to_owned(),
            title: "  Fixture Portal  ".to_owned(),
            fields,
            updated_at: 1_700_000_000_000,
            rating: Some(9),
            installed: true,
            play_minutes: 125,
        }
    }

    fn json_of(c: &LocalChange) -> serde_json::Value {
        serde_json::to_value(mark_for(c).unwrap().mark).unwrap()
    }

    #[test]
    fn only_changed_fields_are_sent() {
        assert_eq!(
            json_of(&change(FIELD_RATING)),
            json!({"kind": "game", "platform": "steam", "platformId": "620",
                   "title": "Fixture Portal", "rating": 9, "at": 1_700_000_000_000_i64})
        );
        assert_eq!(
            json_of(&change(FIELD_PLAY | FIELD_INSTALLED)),
            json!({"kind": "game", "platform": "steam", "platformId": "620",
                   "title": "Fixture Portal", "playMinutes": 125, "installed": true,
                   "at": 1_700_000_000_000_i64})
        );
    }

    #[test]
    fn a_hidden_only_change_still_sends_the_game() {
        let mark = mark_for(&change(FIELD_HIDDEN)).unwrap();

        assert_eq!(
            (
                mark.mark.rating,
                mark.mark.play_minutes,
                mark.mark.installed
            ),
            (None, None, None)
        );
        assert_eq!(mark.clears, (7, 1_700_000_000_000));
    }

    #[test]
    fn a_cleared_rating_is_left_out() {
        let cleared = LocalChange {
            rating: None,
            ..change(FIELD_RATING)
        };

        assert!(json_of(&cleared).get("rating").is_none());
    }

    #[test]
    fn marks_lorestep_would_refuse_are_not_built() {
        let untitled = LocalChange {
            title: "   ".to_owned(),
            ..change(FIELD_RATING)
        };
        let long_id = LocalChange {
            platform_id: "9".repeat(129),
            ..change(FIELD_RATING)
        };

        assert!(mark_for(&untitled).is_none());
        assert!(mark_for(&long_id).is_none());
    }

    #[test]
    fn long_titles_are_cut_to_200_chars() {
        let long = LocalChange {
            title: "é".repeat(300),
            ..change(FIELD_RATING)
        };

        assert_eq!(mark_for(&long).unwrap().mark.title.chars().count(), 200);
    }

    #[test]
    fn batches_hold_at_most_200_marks() {
        let marks: Vec<_> = (0..450)
            .map(|i| {
                mark_for(&LocalChange {
                    game_id: i,
                    ..change(FIELD_RATING)
                })
                .unwrap()
            })
            .collect();

        let sizes: Vec<usize> = batches(marks).iter().map(Vec::len).collect();

        assert_eq!(sizes, [200, 200, 50]);
    }

    #[test]
    fn batches_stay_under_the_body_cap() {
        let marks: Vec<_> = (0..200)
            .map(|i| {
                mark_for(&LocalChange {
                    game_id: i,
                    // Each escapes to six bytes (\u0001): about 1.4 KiB a mark.
                    title: "\u{1}".repeat(200),
                    platform_id: "9".repeat(128),
                    ..change(FIELD_RATING)
                })
                .unwrap()
            })
            .collect();

        let all = batches(marks);

        assert!(all.len() > 1);
        for batch in &all {
            assert!(push_body(batch).unwrap().len() <= MAX_BODY_BYTES);
        }
        assert_eq!(all.iter().map(Vec::len).sum::<usize>(), 200);
    }
}
