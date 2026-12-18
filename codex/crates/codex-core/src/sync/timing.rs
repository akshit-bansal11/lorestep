//! Clocks and waits for sync: epoch ms, the two date formats Lorestep sends (ISO 8601 in JSON, an
//! HTTP date in `Retry-After`), and the retry pause. Pure apart from [`now_ms`].
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// The first retry after a server or network failure; doubles per failure up to [`BACKOFF_MAX`].
pub const BACKOFF_MIN: Duration = Duration::from_secs(30);
/// The longest pause between retries.
pub const BACKOFF_MAX: Duration = Duration::from_secs(15 * 60);
/// A `Retry-After` longer than this is cut to it, so one bad header cannot stop sync for days.
pub const RETRY_AFTER_MAX: Duration = Duration::from_secs(60 * 60);

/// Now, in ms since the Unix epoch; 0 if the clock is before 1970.
pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| i64::try_from(d.as_millis()).unwrap_or(i64::MAX))
}

/// Days from 1970-01-01 to a proleptic Gregorian date (Howard Hinnant's `days_from_civil`).
fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let y = if month <= 2 { year - 1 } else { year };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

/// Seconds since the epoch of a date and time of day, after range checks.
fn epoch_secs(date: (i64, i64, i64), time: (i64, i64, i64)) -> Option<i64> {
    let ((y, mo, d), (h, mi, s)) = (date, time);
    let valid = (1..=12).contains(&mo)
        && (1..=31).contains(&d)
        && (0..24).contains(&h)
        && (0..60).contains(&mi)
        && (0..=60).contains(&s);
    valid.then(|| days_from_civil(y, mo, d) * 86_400 + h * 3_600 + mi * 60 + s)
}

/// The digits `s[a..b]` as a number; `None` unless every byte is a digit.
fn digits(s: &str, a: usize, b: usize) -> Option<i64> {
    let t = s.get(a..b)?;
    if t.is_empty() || !t.bytes().all(|c| c.is_ascii_digit()) {
        return None;
    }
    t.parse().ok()
}

/// An ISO 8601 / RFC 3339 timestamp (`2026-12-18T10:20:30.123Z`, or with a `+05:30` offset) in
/// epoch ms. Fractions past ms are dropped.
pub fn parse_iso_ms(s: &str) -> Option<i64> {
    let seps = [(4, "-"), (7, "-"), (13, ":"), (16, ":")];
    if seps.iter().any(|&(i, c)| s.get(i..=i) != Some(c))
        || !matches!(s.get(10..11), Some("T" | "t" | " "))
    {
        return None;
    }
    let date = (digits(s, 0, 4)?, digits(s, 5, 7)?, digits(s, 8, 10)?);
    let time = (digits(s, 11, 13)?, digits(s, 14, 16)?, digits(s, 17, 19)?);
    let secs = epoch_secs(date, time)?;
    let mut rest = s.get(19..)?;
    let mut ms = 0;
    if let Some(frac) = rest.strip_prefix('.') {
        let n = frac.bytes().take_while(u8::is_ascii_digit).count();
        let first = frac.get(..n.min(3))?;
        ms = digits(first, 0, first.len())? * [100, 10, 1].get(first.len() - 1).copied()?;
        rest = frac.get(n..)?;
    }
    let offset = match rest {
        "Z" | "z" => 0,
        _ => {
            let sign = match rest.get(0..1)? {
                "+" => 1,
                "-" => -1,
                _ => return None,
            };
            if rest.len() != 6 || rest.get(3..4) != Some(":") {
                return None;
            }
            sign * (digits(rest, 1, 3)? * 60 + digits(rest, 4, 6)?)
        }
    };
    Some((secs - offset * 60) * 1000 + ms)
}

/// An IMF-fixdate (`Sun, 06 Nov 1994 08:49:37 GMT`, RFC 9110 5.6.7) in epoch seconds.
pub fn parse_http_date(s: &str) -> Option<i64> {
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    let parts: Vec<&str> = s.split_whitespace().collect();
    let [_, day, month, year, clock, "GMT"] = parts.as_slice() else {
        return None;
    };
    let month = MONTHS.iter().position(|m| m == month)?;
    let month = i64::try_from(month).ok()? + 1;
    if clock.len() != 8 || clock.get(2..3) != Some(":") || clock.get(5..6) != Some(":") {
        return None;
    }
    let time = (
        digits(clock, 0, 2)?,
        digits(clock, 3, 5)?,
        digits(clock, 6, 8)?,
    );
    let date = (
        digits(year, 0, year.len())?,
        month,
        digits(day, 0, day.len())?,
    );
    epoch_secs(date, time)
}

/// How long a `Retry-After` value (delay seconds or an HTTP date) asks to wait from `now_ms`,
/// at most [`RETRY_AFTER_MAX`]. `None` when it is neither form.
pub fn retry_after(value: &str, now_ms: i64) -> Option<Duration> {
    let value = value.trim();
    let wait = match value.parse::<u64>() {
        Ok(secs) => Duration::from_secs(secs),
        Err(_) => {
            let at_ms = parse_http_date(value)?.saturating_mul(1000);
            Duration::from_millis(u64::try_from(at_ms.saturating_sub(now_ms)).unwrap_or(0))
        }
    };
    Some(wait.min(RETRY_AFTER_MAX))
}

/// The pause after `failures` failures in a row (1 or more): 30 s, doubling, at most 15 min.
pub fn backoff(failures: u32) -> Duration {
    let doublings = failures.saturating_sub(1).min(16);
    BACKOFF_MIN.saturating_mul(1 << doublings).min(BACKOFF_MAX)
}

/// `wait` plus up to a quarter more, picked by `seed`, so many PCs that failed together do not
/// all retry in the same second.
pub fn with_jitter(wait: Duration, seed: u64) -> Duration {
    let quarter = wait.as_millis() / 4;
    let extra = if quarter == 0 {
        0
    } else {
        u128::from(seed) % quarter
    };
    wait + Duration::from_millis(u64::try_from(extra).unwrap_or(0))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn iso_timestamps_parse_to_epoch_ms() {
        assert_eq!(parse_iso_ms("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(
            parse_iso_ms("2026-12-18T10:20:30.123Z"),
            Some(1_797_589_230_123)
        );
        assert_eq!(
            parse_iso_ms("2026-12-18T10:20:30.5Z"),
            Some(1_797_589_230_500)
        );
        assert_eq!(
            parse_iso_ms("2026-12-18T10:20:30.123456Z"),
            Some(1_797_589_230_123)
        );
        assert_eq!(
            parse_iso_ms("2026-12-18T15:50:30+05:30"),
            Some(1_797_589_230_000)
        );
        assert_eq!(parse_iso_ms("2000-02-29T00:00:00Z"), Some(951_782_400_000));
    }

    #[test]
    fn malformed_iso_timestamps_are_none() {
        for bad in [
            "",
            "2026-12-18",
            "2026-12-18T10:20:30",
            "2026-13-18T10:20:30Z",
            "2026-12-18T25:20:30Z",
            "2026-12-18T10:20:30.Z",
            "2026-12-18T10:20:30+0530",
            "2026-12-18X10:20:30Z",
            "２026-12-18T10:20:30Z",
        ] {
            assert_eq!(parse_iso_ms(bad), None, "{bad}");
        }
    }

    #[test]
    fn http_dates_parse_and_others_do_not() {
        assert_eq!(
            parse_http_date("Sun, 06 Nov 1994 08:49:37 GMT"),
            Some(784_111_777)
        );
        assert_eq!(parse_http_date("Sunday, 06-Nov-94 08:49:37 GMT"), None);
        assert_eq!(parse_http_date("Sun, 06 Nov 1994 08:49:37 UTC"), None);
        assert_eq!(parse_http_date("Sun, 06 Xyz 1994 08:49:37 GMT"), None);
    }

    #[test]
    fn retry_after_reads_seconds_or_a_date_and_is_capped() {
        let now = 784_111_777_000;
        assert_eq!(retry_after("120", now), Some(Duration::from_secs(120)));
        assert_eq!(retry_after(" 0 ", now), Some(Duration::ZERO));
        assert_eq!(
            retry_after("Sun, 06 Nov 1994 08:50:37 GMT", now),
            Some(Duration::from_secs(60))
        );
        assert_eq!(
            retry_after("Sun, 06 Nov 1994 08:48:37 GMT", now),
            Some(Duration::ZERO)
        );
        assert_eq!(retry_after("999999", now), Some(RETRY_AFTER_MAX));
        assert_eq!(retry_after("soon", now), None);
        assert_eq!(retry_after("-5", now), None);
    }

    #[test]
    fn backoff_doubles_from_30_seconds_to_15_minutes() {
        assert_eq!(backoff(1), Duration::from_secs(30));
        assert_eq!(backoff(2), Duration::from_secs(60));
        assert_eq!(backoff(5), Duration::from_secs(480));
        assert_eq!(backoff(6), BACKOFF_MAX);
        assert_eq!(backoff(u32::MAX), BACKOFF_MAX);
    }

    #[test]
    fn jitter_adds_at_most_a_quarter() {
        let wait = Duration::from_secs(60);
        for seed in [0, 1, 14_999, 15_000, u64::MAX] {
            let j = with_jitter(wait, seed);
            assert!(j >= wait && j < wait + Duration::from_secs(15), "{seed}");
        }
        assert_eq!(with_jitter(Duration::ZERO, 7), Duration::ZERO);
    }
}
