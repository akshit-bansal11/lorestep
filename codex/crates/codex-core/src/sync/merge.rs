//! Last write wins, per field, between a pulled Lorestep entry and the local row. Pure.
use crate::platform::Platform;
use crate::sync::FIELD_RATING;

/// The canonical Lorestep statuses (`CANONICAL_STATUSES`, src/constants/log/statuses.ts).
pub const STATUSES: [&str; 5] = ["planned", "in_progress", "completed", "on_hold", "dropped"];

/// One pulled game entry, for one of its store links. For `status` and `rating` the outer `None`
/// means "leave the local value alone" (absent or not a value Codex can store); `Some(None)` is
/// a clear.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RemoteGame {
    pub platform: Platform,
    pub platform_id: String,
    pub status: Option<Option<String>>,
    pub rating: Option<Option<i64>>,
    /// Epoch ms of the entry's last change on Lorestep.
    pub at: i64,
}

/// The local row a pulled entry lands on, and its unsent changes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LocalGame {
    pub rating: Option<i64>,
    pub status: Option<String>,
    /// `FIELD_*` bits not yet accepted by Lorestep; 0 for none.
    pub dirty_fields: i64,
    /// Epoch ms of the latest unsent change; meaningless when `dirty_fields` is 0.
    pub dirty_at: i64,
}

/// What to write locally. `None` leaves a field as it is.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Merge {
    pub rating: Option<Option<i64>>,
    pub status: Option<Option<String>>,
    /// `FIELD_*` bits whose unsent local change lost to Lorestep's newer value.
    pub clear_fields: i64,
}

impl Merge {
    /// True when nothing needs writing.
    pub fn is_empty(&self) -> bool {
        *self == Self::default()
    }
}

/// Lorestep's rating wins unless a local rating change is unsent and at least as new; Codex never
/// edits the status, so Lorestep's always wins.
pub fn merge(local: &LocalGame, remote: &RemoteGame) -> Merge {
    let mut out = Merge::default();
    if let Some(status) = &remote.status
        && *status != local.status
    {
        out.status = Some(status.clone());
    }
    if let Some(rating) = remote.rating {
        let dirty = local.dirty_fields & FIELD_RATING != 0;
        if dirty && local.dirty_at >= remote.at {
            return out;
        }
        if rating != local.rating {
            out.rating = Some(rating);
        }
        if dirty {
            out.clear_fields |= FIELD_RATING;
        }
    }
    out
}

/// A pulled status as Codex stores it: `Some(None)` clears, an unknown id is ignored.
pub fn status_value(status: Option<&str>) -> Option<Option<String>> {
    match status {
        None => Some(None),
        Some(s) if STATUSES.contains(&s) => Some(Some(s.to_owned())),
        Some(_) => None,
    }
}

/// A pulled rating as Codex stores it: `Some(None)` clears, a value outside 1 to 10 is ignored.
pub fn rating_value(rating: Option<i64>) -> Option<Option<i64>> {
    match rating {
        None => Some(None),
        Some(r) if (1..=10).contains(&r) => Some(Some(r)),
        Some(_) => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sync::FIELD_PLAY;

    fn local(rating: Option<i64>, dirty_fields: i64, dirty_at: i64) -> LocalGame {
        LocalGame {
            rating,
            status: None,
            dirty_fields,
            dirty_at,
        }
    }

    fn remote(rating: Option<i64>, status: Option<&str>, at: i64) -> RemoteGame {
        RemoteGame {
            platform: Platform::Steam,
            platform_id: "620".to_owned(),
            status: status_value(status),
            rating: rating_value(rating),
            at,
        }
    }

    #[test]
    fn a_newer_remote_rating_wins_over_an_unsent_local_one() {
        let m = merge(
            &local(Some(4), FIELD_RATING, 100),
            &remote(Some(8), None, 200),
        );

        assert_eq!(m.rating, Some(Some(8)));
        assert_eq!(m.clear_fields, FIELD_RATING);
    }

    #[test]
    fn a_newer_or_equal_unsent_local_rating_is_kept() {
        for at in [100, 99] {
            let m = merge(
                &local(Some(4), FIELD_RATING, 100),
                &remote(Some(8), None, at),
            );

            assert_eq!(m.rating, None);
            assert_eq!(m.clear_fields, 0);
        }
    }

    #[test]
    fn a_synced_local_rating_takes_the_remote_value_and_clear() {
        let changed = merge(&local(Some(4), 0, 0), &remote(Some(6), None, 1));
        let cleared = merge(&local(Some(4), FIELD_PLAY, 500), &remote(None, None, 1));
        let same = merge(&local(Some(6), 0, 0), &remote(Some(6), None, 1));

        assert_eq!(changed.rating, Some(Some(6)));
        assert_eq!(cleared.rating, Some(None));
        assert_eq!(cleared.clear_fields, 0);
        assert!(same.is_empty());
    }

    #[test]
    fn the_remote_status_always_wins_and_unknown_ids_are_ignored() {
        let set = merge(
            &local(None, FIELD_RATING, 900),
            &remote(None, Some("completed"), 1),
        );
        let unknown = remote(None, Some("watching"), 1);

        assert_eq!(set.status, Some(Some("completed".to_owned())));
        assert_eq!(unknown.status, None);
        assert_eq!(merge(&local(None, 0, 0), &unknown).status, None);
    }

    #[test]
    fn out_of_range_remote_ratings_are_ignored() {
        assert_eq!(rating_value(Some(0)), None);
        assert_eq!(rating_value(Some(11)), None);
        assert_eq!(rating_value(Some(10)), Some(Some(10)));
    }
}
