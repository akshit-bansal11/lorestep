//! Last write wins, per field and per field clock, between a pulled Lorestep entry and the local
//! row. Pure.
use crate::platform::Platform;
use crate::sync::FIELD_RATING;

/// The canonical Lorestep statuses (`CANONICAL_STATUSES`, src/constants/log/statuses.ts).
pub const STATUSES: [&str; 5] = ["planned", "in_progress", "completed", "on_hold", "dropped"];

/// How far ahead of this machine's clock a remote clock may claim to be (5 min); a later one is
/// pulled back to it, so a skewed or hostile clock cannot pin a field forever.
pub const MAX_CLOCK_SKEW_MS: i64 = 5 * 60 * 1000;

/// One pulled field: the value (`None` is a clear) and the epoch ms it was set on Lorestep.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Stamped<T> {
    pub value: Option<T>,
    pub at: i64,
}

/// One pulled game entry, for one of its store links. A field is `None` when the pull says
/// nothing Codex can use about it (no clock for a clear, or a value Codex cannot store): the
/// local value is left alone.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RemoteGame {
    pub platform: Platform,
    pub platform_id: String,
    pub status: Option<Stamped<String>>,
    pub rating: Option<Stamped<i64>>,
}

/// The local row a pulled entry lands on, with its field clocks (epoch ms, `None` never set).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LocalGame {
    pub rating: Option<i64>,
    pub rating_at: Option<i64>,
    pub status: Option<String>,
    pub status_at: Option<i64>,
    /// `FIELD_*` bits not yet accepted by Lorestep; 0 for none.
    pub dirty_fields: i64,
}

/// What to write locally, each with the clock to store. `None` leaves a field as it is.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Merge {
    pub rating: Option<Stamped<i64>>,
    pub status: Option<Stamped<String>>,
    /// `FIELD_*` bits whose unsent local change lost to Lorestep's newer value.
    pub clear_fields: i64,
}

impl Merge {
    /// True when nothing needs writing.
    pub fn is_empty(&self) -> bool {
        *self == Self::default()
    }
}

/// Each field takes Lorestep's value only when Lorestep's clock is newer than the local one; a
/// tie keeps the local value. A local rating change that loses is dropped from the queue.
pub fn merge(local: &LocalGame, remote: &RemoteGame) -> Merge {
    let mut out = Merge::default();
    if let Some(status) = &remote.status
        && status.at > local.status_at.unwrap_or(0)
    {
        out.status = Some(status.clone());
    }
    if let Some(rating) = &remote.rating
        && rating.at > local.rating_at.unwrap_or(0)
    {
        out.rating = Some(rating.clone());
        if local.dirty_fields & FIELD_RATING != 0 {
            out.clear_fields |= FIELD_RATING;
        }
    }
    out
}

/// A pulled field as Codex merges it. `at` is the field's own clock; `fallback` (the entry's
/// `updatedAt`) stands in only for a value, never for a clear, so an entry that merely lacks the
/// field never wipes it. Both clocks are capped at `now` + [`MAX_CLOCK_SKEW_MS`]. `None` when
/// `valid` refuses the value or nothing says when a clear happened.
pub fn stamp<T>(
    value: Option<T>,
    at: Option<i64>,
    fallback: i64,
    now: i64,
    valid: impl Fn(&T) -> bool,
) -> Option<Stamped<T>> {
    let at = match (&value, at) {
        (Some(v), _) if !valid(v) => return None,
        (_, Some(at)) => at,
        (Some(_), None) => fallback,
        (None, None) => return None,
    };
    Some(Stamped {
        value,
        at: at.min(now.saturating_add(MAX_CLOCK_SKEW_MS)),
    })
}

/// True for a canonical status id.
pub fn known_status(status: &str) -> bool {
    STATUSES.contains(&status)
}

/// True for a rating Codex can store (1 to 10).
pub fn known_rating(rating: &i64) -> bool {
    (1..=10).contains(rating)
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOW: i64 = 1_000_000;

    fn local(rating: Option<i64>, rating_at: Option<i64>, dirty_fields: i64) -> LocalGame {
        LocalGame {
            rating,
            rating_at,
            status: None,
            status_at: None,
            dirty_fields,
        }
    }

    fn remote(rating: Option<i64>, rating_at: Option<i64>, updated_at: i64) -> RemoteGame {
        RemoteGame {
            platform: Platform::Steam,
            platform_id: "620".to_owned(),
            status: None,
            rating: stamp(rating, rating_at, updated_at, NOW, known_rating),
        }
    }

    #[test]
    fn a_newer_remote_rating_wins_over_an_unsent_local_one() {
        let m = merge(
            &local(Some(4), Some(100), FIELD_RATING),
            &remote(Some(8), Some(200), 200),
        );

        assert_eq!(
            m.rating,
            Some(Stamped {
                value: Some(8),
                at: 200
            })
        );
        assert_eq!(m.clear_fields, FIELD_RATING);
    }

    #[test]
    fn a_stale_or_equal_remote_clock_loses() {
        for at in [100, 99] {
            let m = merge(
                &local(Some(4), Some(100), FIELD_RATING),
                &remote(Some(8), Some(at), 900),
            );

            assert!(m.is_empty(), "{at}");
        }
    }

    #[test]
    fn a_null_rating_without_a_clock_keeps_the_local_one() {
        let m = merge(&local(Some(7), Some(50), 0), &remote(None, None, 900));

        assert!(m.is_empty());
    }

    #[test]
    fn a_clear_applies_only_with_a_newer_clock() {
        let newer = merge(&local(Some(7), Some(50), 0), &remote(None, Some(60), 900));
        let older = merge(&local(Some(7), Some(50), 0), &remote(None, Some(40), 900));

        assert_eq!(
            newer.rating,
            Some(Stamped {
                value: None,
                at: 60
            })
        );
        assert!(older.is_empty());
    }

    #[test]
    fn a_future_clock_is_capped_at_five_minutes_ahead() {
        let far = remote(Some(3), Some(i64::MAX), 0);

        assert_eq!(far.rating.unwrap().at, NOW + MAX_CLOCK_SKEW_MS);
        let m = merge(
            &local(Some(4), Some(NOW + MAX_CLOCK_SKEW_MS), FIELD_RATING),
            &remote(Some(3), Some(i64::MAX), 0),
        );
        assert!(m.is_empty());
    }

    #[test]
    fn a_value_without_its_own_clock_uses_updated_at() {
        assert_eq!(
            remote(Some(6), None, 70).rating,
            Some(Stamped {
                value: Some(6),
                at: 70
            })
        );
    }

    #[test]
    fn statuses_follow_their_own_clock_and_unknown_ids_are_ignored() {
        let mut r = remote(None, None, 0);
        r.status = stamp(Some("completed".to_owned()), Some(30), 0, NOW, |s| {
            known_status(s)
        });
        let mut l = local(None, None, 0);

        assert_eq!(
            merge(&l, &r).status.unwrap().value.as_deref(),
            Some("completed")
        );
        l.status_at = Some(30);
        assert!(merge(&l, &r).is_empty());
        assert_eq!(
            stamp(Some("watching".to_owned()), Some(1), 0, NOW, |s| {
                known_status(s)
            }),
            None
        );
    }

    #[test]
    fn out_of_range_remote_ratings_are_ignored() {
        assert_eq!(stamp(Some(0), Some(1), 0, NOW, known_rating), None);
        assert_eq!(stamp(Some(11), Some(1), 0, NOW, known_rating), None);
        assert!(stamp(Some(10), Some(1), 0, NOW, known_rating).is_some());
    }
}
