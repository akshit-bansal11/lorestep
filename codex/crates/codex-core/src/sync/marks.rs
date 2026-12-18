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
    /// A hand-made game the user removed (contract v1.2; platform `custom` only).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub removed: Option<bool>,
    /// Epoch ms of the change: the LWW clock of the fields this mark carries.
    pub at: i64,
}

/// One game's marks and the `(game_id, updated_at)` that clears them once Lorestep accepts all.
/// A changed rating goes in its own mark stamped with the rating's clock, so a later play session
/// never makes an old rating look new.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Outgoing {
    pub platform_id: String,
    pub marks: Vec<Mark>,
    pub clears: (i64, i64),
}

/// The ids Lorestep stores for game platforms: `^[A-Za-z0-9._:!-]{1,128}$`.
pub fn valid_platform_id(id: &str) -> bool {
    (1..=MAX_PLATFORM_ID).contains(&id.len())
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b".:_!-".contains(&b))
}

/// The marks for one change; `None` when Lorestep would refuse them (no title, an id outside its
/// pattern), so the change stays queued instead of failing a whole batch. A cleared rating is not
/// sent: a mark cannot clear one.
pub fn mark_for(change: &LocalChange) -> Option<Outgoing> {
    let title: String = change.title.trim().chars().take(MAX_TITLE_CHARS).collect();
    if title.is_empty() || !valid_platform_id(&change.platform_id) || change.updated_at <= 0 {
        return None;
    }
    let has = |bit: i64| change.fields & bit != 0;
    let base = Mark {
        kind: "game",
        platform: change.platform.as_str(),
        platform_id: change.platform_id.clone(),
        title,
        rating: None,
        play_minutes: None,
        installed: None,
        removed: None,
        at: change.updated_at,
    };
    let mut marks = Vec::new();
    if change.removed {
        marks.push(Mark {
            removed: Some(true),
            ..base
        });
    } else {
        let rating = change
            .rating
            .filter(|r| has(FIELD_RATING) && (1..=10).contains(r));
        if let Some(rating) = rating {
            marks.push(Mark {
                rating: Some(rating),
                at: change.rating_at.unwrap_or(change.updated_at),
                ..base.clone()
            });
        }
        let play_minutes = has(FIELD_PLAY).then_some(change.play_minutes.max(0));
        let installed = has(FIELD_INSTALLED).then_some(change.installed);
        if play_minutes.is_some() || installed.is_some() || marks.is_empty() {
            marks.push(Mark {
                play_minutes,
                installed,
                ..base
            });
        }
    }
    Some(Outgoing {
        platform_id: change.platform_id.clone(),
        marks,
        clears: (change.game_id, change.updated_at),
    })
}

/// Splits games into push bodies of at most [`MAX_MARKS`] marks and [`MAX_BODY_BYTES`] bytes,
/// never splitting one game's marks.
pub fn batches(outgoing: Vec<Outgoing>) -> Vec<Vec<Outgoing>> {
    let mut all = Vec::new();
    let mut batch: Vec<Outgoing> = Vec::new();
    let (mut count, mut bytes) = (0, ENVELOPE_BYTES);
    for item in outgoing {
        // Marks are at most a few KiB (titles are capped), so a game always fits an empty batch.
        let size: usize = item
            .marks
            .iter()
            .map(|m| serde_json::to_vec(m).map_or(0, |v| v.len()) + 1)
            .sum();
        let n = item.marks.len();
        if !batch.is_empty() && (count + n > MAX_MARKS || bytes + size > MAX_BODY_BYTES) {
            all.push(std::mem::take(&mut batch));
            (count, bytes) = (0, ENVELOPE_BYTES);
        }
        count += n;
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
        marks: batch.iter().flat_map(|o| &o.marks).collect(),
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
            rating_at: Some(1_600_000_000_000),
            installed: true,
            play_minutes: 125,
            removed: false,
        }
    }

    fn json_of(c: &LocalChange) -> serde_json::Value {
        serde_json::to_value(&mark_for(c).unwrap().marks).unwrap()
    }

    #[test]
    fn only_changed_fields_are_sent() {
        assert_eq!(
            json_of(&change(FIELD_PLAY | FIELD_INSTALLED)),
            json!([{"kind": "game", "platform": "steam", "platformId": "620",
                    "title": "Fixture Portal", "playMinutes": 125, "installed": true,
                    "at": 1_700_000_000_000_i64}])
        );
    }

    #[test]
    fn a_rating_goes_alone_with_its_own_clock_not_the_play_clock() {
        assert_eq!(
            json_of(&change(FIELD_RATING | FIELD_PLAY)),
            json!([
                {"kind": "game", "platform": "steam", "platformId": "620",
                 "title": "Fixture Portal", "rating": 9, "at": 1_600_000_000_000_i64},
                {"kind": "game", "platform": "steam", "platformId": "620",
                 "title": "Fixture Portal", "playMinutes": 125, "at": 1_700_000_000_000_i64}
            ])
        );
    }

    #[test]
    fn a_removed_custom_game_sends_removed() {
        let removed = LocalChange {
            game_id: 0,
            platform: Platform::Custom,
            platform_id: "c-1".to_owned(),
            fields: FIELD_INSTALLED,
            removed: true,
            ..change(0)
        };

        assert_eq!(
            json_of(&removed),
            json!([{"kind": "game", "platform": "custom", "platformId": "c-1",
                    "title": "Fixture Portal", "removed": true, "at": 1_700_000_000_000_i64}])
        );
    }

    #[test]
    fn a_hidden_only_change_still_sends_the_game() {
        let out = mark_for(&change(FIELD_HIDDEN)).unwrap();

        assert_eq!(out.marks.len(), 1);
        assert_eq!(
            (
                out.marks[0].rating,
                out.marks[0].play_minutes,
                out.marks[0].installed
            ),
            (None, None, None)
        );
        assert_eq!(out.clears, (7, 1_700_000_000_000));
    }

    #[test]
    fn a_cleared_rating_is_left_out() {
        let cleared = LocalChange {
            rating: None,
            ..change(FIELD_RATING)
        };

        assert!(json_of(&cleared)[0].get("rating").is_none());
    }

    #[test]
    fn ids_outside_the_contract_pattern_are_not_built() {
        for id in ["ns:item:app", "a.b_c-d!e", "1"] {
            assert!(valid_platform_id(id), "{id}");
        }
        let too_long = "9".repeat(129);
        for id in ["", "has space", "slash/id", "ünïcode", too_long.as_str()] {
            let bad = LocalChange {
                platform_id: id.to_owned(),
                ..change(FIELD_RATING)
            };
            assert!(mark_for(&bad).is_none(), "{id}");
        }
        let untitled = LocalChange {
            title: "   ".to_owned(),
            ..change(FIELD_RATING)
        };
        assert!(mark_for(&untitled).is_none());
    }

    #[test]
    fn long_titles_are_cut_to_200_chars() {
        let long = LocalChange {
            title: "é".repeat(300),
            ..change(FIELD_RATING)
        };

        assert_eq!(mark_for(&long).unwrap().marks[0].title.chars().count(), 200);
    }

    #[test]
    fn batches_hold_at_most_200_marks_and_keep_a_game_together() {
        let games: Vec<_> = (0..150)
            .map(|i| {
                mark_for(&LocalChange {
                    game_id: i,
                    ..change(FIELD_RATING | FIELD_PLAY)
                })
                .unwrap()
            })
            .collect();

        let sizes: Vec<usize> = batches(games).iter().map(Vec::len).collect();

        assert_eq!(sizes, [100, 50]);
    }

    #[test]
    fn batches_stay_under_the_body_cap() {
        let games: Vec<_> = (0..200)
            .map(|i| {
                mark_for(&LocalChange {
                    game_id: i,
                    // Each escapes to six bytes (\u0001): about 1.4 KiB a mark.
                    title: "\u{1}".repeat(200),
                    platform_id: "9".repeat(128),
                    ..change(FIELD_PLAY)
                })
                .unwrap()
            })
            .collect();

        let all = batches(games);

        assert!(all.len() > 1);
        for batch in &all {
            assert!(push_body(batch).unwrap().len() <= MAX_BODY_BYTES);
        }
        assert_eq!(all.iter().map(Vec::len).sum::<usize>(), 200);
    }
}
