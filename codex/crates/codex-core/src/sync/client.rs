//! One sync run against Lorestep: push every queued change in batches, then pull everything new
//! since the cursor and merge it. The pull runs whatever happened to the push. Blocking: call it
//! off the UI thread. The access token is only ever an `Authorization` header here; no error
//! carries it, a URL or a body.
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use serde::de::DeserializeOwned;

use crate::auth::AuthError;
use crate::auth::form;
use crate::auth::session::Auth;
use crate::library::Library;
use crate::net::http::{self, HttpError, Method, Request, Response};
use crate::sync::marks::{self, MAX_MARKS, Outgoing};
use crate::sync::pull::{self, PullPage, PushOutcome};
use crate::sync::timing::{now_ms, retry_after};

/// Lorestep's sync API.
pub const API_BASE: &str = "https://lorestep.akshitbansal.dev/api/v1/sync";
/// Entries per pull page to start with.
const PULL_LIMIT: usize = 100;
/// The smallest page a too-large answer halves down to.
const PULL_LIMIT_MIN: usize = 10;
/// Pages per run; the next run carries on from the cursor.
const MAX_PULL_PAGES: usize = 20;
/// Queued games read per run; the next run sends the rest.
const MAX_PUSH_PER_RUN: usize = MAX_MARKS * 25;
/// The wait after a 429 that names none.
const DEFAULT_RATE_WAIT: Duration = Duration::from_secs(60);
/// After Lorestep refuses marks as invalid, pushing pauses this long (or until the app restarts):
/// the same marks would be refused again until the server learns them.
pub const PUSH_PAUSE: Duration = Duration::from_secs(6 * 60 * 60);

/// Set when Lorestep refused a push as invalid; in memory, so a restart tries again.
static PUSH_PAUSED_UNTIL: Mutex<Option<Instant>> = Mutex::new(None);

/// Why a run stopped. `Display` is safe to show and log.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum SyncError {
    #[error("Sign in to Lorestep to sync.")]
    NeedsSignIn,
    #[error("Lorestep can't be reached. Changes wait here until it can.")]
    Offline,
    #[error("Lorestep asked Codex to slow down. Sync resumes shortly.")]
    RateLimited(Duration),
    #[error("Lorestep answered {0}. Sync tries again shortly.")]
    Server(u16),
    #[error("Lorestep refused the sync ({status}): {message}")]
    Refused {
        status: u16,
        code: String,
        message: String,
    },
    #[error("Lorestep can't take Codex's changes yet. They wait here; pulling still works.")]
    WaitingForServer,
    #[error("Lorestep's answer was too large to read.")]
    TooLarge,
    #[error("Lorestep sent an answer Codex can't read.")]
    BadAnswer,
    #[error("The library couldn't record the sync: {0}")]
    Library(String),
}

impl SyncError {
    /// The wait Lorestep asked for, when it asked.
    pub fn retry_after(&self) -> Option<Duration> {
        match self {
            Self::RateLimited(wait) => Some(*wait),
            _ => None,
        }
    }

    /// True for a 404: the endpoint (or the item) does not exist yet.
    pub fn is_not_found(&self) -> bool {
        matches!(self, Self::Refused { status: 404, .. })
    }

    /// True when Lorestep refused a body's shape (`400 invalid_body`).
    fn is_invalid_body(&self) -> bool {
        matches!(self, Self::Refused { status: 400, code, .. } if code == "invalid_body")
    }
}

impl From<crate::error::CoreError> for SyncError {
    fn from(e: crate::error::CoreError) -> Self {
        Self::Library(e.to_string())
    }
}

impl From<AuthError> for SyncError {
    fn from(e: AuthError) -> Self {
        match e {
            AuthError::Unreachable | AuthError::Http(HttpError::Network(_)) => Self::Offline,
            AuthError::Http(HttpError::TooLarge) => Self::TooLarge,
            AuthError::Server(status) => Self::Server(status),
            AuthError::BadAnswer | AuthError::Http(_) => Self::BadAnswer,
            _ => Self::NeedsSignIn,
        }
    }
}

/// What a successful run did.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SyncOutcome {
    /// Marks Lorestep accepted.
    pub pushed: usize,
    /// Queued games left unsent because Lorestep could never store them (an id outside its
    /// pattern, no title); they stay queued.
    pub skipped: usize,
    /// Pulled entries that changed a local row.
    pub pulled: usize,
    /// Epoch ms when the run finished.
    pub at: i64,
}

/// What a push did: marks accepted, and changes no mark could be built for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Pushed {
    accepted: usize,
    skipped: usize,
}

fn push_paused() -> bool {
    PUSH_PAUSED_UNTIL
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .is_some_and(|until| Instant::now() < until)
}

/// Pushes (unless paused), then pulls whatever the push did. Records the outcome or the error.
pub fn sync_once(library: &Library, auth: &Auth) -> Result<SyncOutcome, SyncError> {
    let pushed = if push_paused() {
        Err(SyncError::WaitingForServer)
    } else {
        push_with(library, |body| {
            call(auth, Method::Post, &format!("{API_BASE}/push"), body)
        })
    };
    if pushed == Err(SyncError::WaitingForServer) {
        let mut paused = PUSH_PAUSED_UNTIL
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        if paused.is_none_or(|until| until <= Instant::now()) {
            *paused = Some(Instant::now() + PUSH_PAUSE);
        }
    }
    finish(library, pushed, || {
        pull_with(library, |limit, since| {
            let limit = limit.to_string();
            let mut query = vec![("kinds", "game"), ("limit", limit.as_str())];
            if let Some(since) = since {
                query.push(("since", since));
            }
            let url = format!("{API_BASE}?{}", form::encode(&query));
            call(auth, Method::Get, &url, &[])
        })
    })
}

/// Runs the pull whatever the push did, then records the run. A push error wins over a pull
/// error: it is the one the user can act on, and the pull already moved the cursor if it worked.
fn finish(
    library: &Library,
    pushed: Result<Pushed, SyncError>,
    pull: impl FnOnce() -> Result<usize, SyncError>,
) -> Result<SyncOutcome, SyncError> {
    let pulled = pull();
    let result = match (pushed, pulled) {
        (Ok(p), Ok(pulled)) => {
            let at = now_ms();
            library.record_push(at)?;
            Ok(SyncOutcome {
                pushed: p.accepted,
                skipped: p.skipped,
                pulled,
                at,
            })
        }
        (Err(e), _) | (Ok(_), Err(e)) => Err(e),
    };
    if let Err(e) = &result {
        // A failure to record the failure leaves the previous message; the status event still
        // carries this one.
        let _ = library.record_sync_error(&e.to_string());
    }
    result
}

/// Sends every queued change, newest first, one batch at a time; clears each batch's marks as
/// Lorestep accepts them. A batch refused as invalid is left queued and the rest still go;
/// the push then ends as [`SyncError::WaitingForServer`]. Any other failure stops the push.
fn push_with(
    library: &Library,
    mut send: impl FnMut(&[u8]) -> Result<PushOutcome, SyncError>,
) -> Result<Pushed, SyncError> {
    let changes = library.pending_changes(MAX_PUSH_PER_RUN)?;
    let outgoing: Vec<Outgoing> = changes.iter().filter_map(marks::mark_for).collect();
    let skipped = changes.len() - outgoing.len();
    let mut accepted = 0;
    let mut refused = false;
    for batch in marks::batches(outgoing) {
        let body = marks::push_body(&batch).map_err(|_| SyncError::BadAnswer)?;
        let outcome = match send(&body) {
            Ok(outcome) => outcome,
            Err(e) if e.is_invalid_body() => {
                refused = true;
                continue;
            }
            Err(e) => return Err(e),
        };
        let keys = outcome.accepted();
        // A game's marks go together; it is done when Lorestep processed every one of them.
        let done: Vec<&Outgoing> = batch
            .iter()
            .filter(|o| {
                o.marks
                    .iter()
                    .all(|m| keys.contains(&(m.platform, m.platform_id.as_str())))
            })
            .collect();
        // Game id 0 is a removed hand-made game (`Library::pending_changes`).
        let (removals, changes): (Vec<&&Outgoing>, Vec<&&Outgoing>) =
            done.iter().partition(|o| o.clears.0 == 0);
        library.clear_changes(&changes.iter().map(|o| o.clears).collect::<Vec<_>>())?;
        library.clear_removals(
            &removals
                .iter()
                .map(|o| (o.platform_id.as_str(), o.clears.1))
                .collect::<Vec<_>>(),
        )?;
        accepted += done.len();
    }
    if refused {
        return Err(SyncError::WaitingForServer);
    }
    Ok(Pushed { accepted, skipped })
}

/// The next page size after a too-large answer at `limit`: half, but not below
/// [`PULL_LIMIT_MIN`]; `None` when already there.
fn smaller_limit(limit: usize) -> Option<usize> {
    (limit > PULL_LIMIT_MIN).then(|| (limit / 2).max(PULL_LIMIT_MIN))
}

/// Pulls pages of game entries from the stored cursor until a short page, and merges each. A
/// page too large to read is asked again at half the size.
fn pull_with(
    library: &Library,
    mut fetch: impl FnMut(usize, Option<&str>) -> Result<PullPage, SyncError>,
) -> Result<usize, SyncError> {
    let mut limit = PULL_LIMIT;
    let mut changed = 0;
    let mut pages = 0;
    while pages < MAX_PULL_PAGES {
        let cursor = library.sync_state()?.cursor;
        let page = match fetch(limit, cursor.as_deref()) {
            Ok(page) => page,
            Err(SyncError::TooLarge) => {
                limit = smaller_limit(limit).ok_or(SyncError::TooLarge)?;
                continue;
            }
            Err(e) => return Err(e),
        };
        pages += 1;
        let now = now_ms();
        changed += library.apply_remote(&page.games(now), page.cursor.as_deref(), now)?;
        if page.len() < limit {
            break;
        }
    }
    Ok(changed)
}

/// One authenticated request to Lorestep; a 2xx answer's `data`, or why there is none.
pub(crate) fn call<T: DeserializeOwned>(
    auth: &Auth,
    method: Method,
    url: &str,
    body: &[u8],
) -> Result<T, SyncError> {
    let res = auth.call(|token| {
        let bearer = format!("Bearer {token}");
        let mut headers = vec![
            ("Authorization", bearer.as_str()),
            ("Accept", "application/json"),
        ];
        if method == Method::Post {
            headers.push(("Content-Type", "application/json"));
        }
        http::send(&Request {
            method,
            url,
            headers: &headers,
            body,
        })
    })?;
    judge(&res, now_ms())?;
    pull::data(&res.body).ok_or(SyncError::BadAnswer)
}

/// Turns a non-2xx status into its error. Pure.
fn judge(res: &Response, now: i64) -> Result<(), SyncError> {
    match res.status {
        200..=299 => Ok(()),
        // `Auth::call` already refreshed once and, on a second 401, ended the session.
        401 => Err(SyncError::NeedsSignIn),
        429 => Err(SyncError::RateLimited(
            res.retry_after
                .as_deref()
                .and_then(|v| retry_after(v, now))
                .unwrap_or(DEFAULT_RATE_WAIT),
        )),
        status @ 500..=599 => Err(SyncError::Server(status)),
        status => {
            let error = pull::error(&res.body);
            Err(SyncError::Refused {
                status,
                code: error.as_ref().map_or_else(String::new, |e| e.code.clone()),
                message: error.map_or_else(|| "no reason given".to_owned(), |e| e.message),
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::game::FoundGame;
    use crate::platform::Platform;

    fn response(status: u16, retry_after: Option<&str>, body: &str) -> Response {
        Response {
            status,
            retry_after: retry_after.map(str::to_owned),
            body: body.as_bytes().to_vec(),
        }
    }

    fn invalid_body() -> SyncError {
        SyncError::Refused {
            status: 400,
            code: "invalid_body".to_owned(),
            message: "Check each mark.".to_owned(),
        }
    }

    #[test]
    fn statuses_map_to_sync_errors() {
        assert_eq!(judge(&response(200, None, ""), 0), Ok(()));
        assert_eq!(
            judge(&response(401, None, ""), 0),
            Err(SyncError::NeedsSignIn)
        );
        assert_eq!(
            judge(&response(429, Some("7"), ""), 0),
            Err(SyncError::RateLimited(Duration::from_secs(7)))
        );
        assert_eq!(
            judge(&response(429, None, ""), 0),
            Err(SyncError::RateLimited(DEFAULT_RATE_WAIT))
        );
        assert_eq!(
            judge(&response(503, None, ""), 0),
            Err(SyncError::Server(503))
        );
        assert_eq!(
            judge(
                &response(
                    400,
                    None,
                    r#"{"error":{"code":"invalid_body","message":"Check each mark."}}"#
                ),
                0
            ),
            Err(invalid_body())
        );
        assert!(
            judge(&response(404, None, ""), 0)
                .unwrap_err()
                .is_not_found()
        );
    }

    #[test]
    fn auth_failures_map_to_sync_states() {
        assert_eq!(SyncError::from(AuthError::Unreachable), SyncError::Offline);
        assert_eq!(
            SyncError::from(AuthError::SignedOut),
            SyncError::NeedsSignIn
        );
        assert_eq!(SyncError::from(AuthError::Revoked), SyncError::NeedsSignIn);
        assert_eq!(
            SyncError::from(AuthError::Server(502)),
            SyncError::Server(502)
        );
        assert_eq!(
            SyncError::from(AuthError::Http(HttpError::TooLarge)),
            SyncError::TooLarge
        );
    }

    fn lib_with_games(n: usize) -> Library {
        let lib = Library::open_in_memory().unwrap();
        let found: Vec<FoundGame> = (0..n)
            .map(|i| FoundGame {
                platform: Platform::Steam,
                platform_id: i.to_string(),
                title: format!("Fixture Game {i}"),
                install_dir: format!(r"D:\Fixture\{i}").into(),
                exe: None,
                launch_args: None,
                work_dir: None,
                size_bytes: None,
            })
            .collect();
        lib.apply_scan(Platform::Steam, &found).unwrap();
        lib
    }

    fn accept_all(body: &[u8]) -> PushOutcome {
        let sent: serde_json::Value = serde_json::from_slice(body).unwrap();
        let results: Vec<serde_json::Value> = sent["marks"]
            .as_array()
            .unwrap()
            .iter()
            .map(|m| json!({"platform": m["platform"], "platformId": m["platformId"]}))
            .collect();
        let answer = json!({"data": {"applied": results.len(), "skipped": 0, "results": results}});
        pull::data(&serde_json::to_vec(&answer).unwrap()).unwrap()
    }

    #[test]
    fn a_refused_batch_stays_queued_and_the_others_still_go() {
        let lib = lib_with_games(MAX_MARKS + 5);
        let mut calls = 0;

        let result = push_with(&lib, |body| {
            calls += 1;
            if calls == 1 {
                Err(invalid_body())
            } else {
                Ok(accept_all(body))
            }
        });

        assert_eq!(result, Err(SyncError::WaitingForServer));
        assert_eq!(calls, 2);
        assert_eq!(lib.pending_changes(1_000).unwrap().len(), MAX_MARKS);
    }

    #[test]
    fn the_pull_runs_after_a_failed_push() {
        let lib = lib_with_games(1);
        let mut pulled = false;

        let result = finish(&lib, Err(SyncError::WaitingForServer), || {
            pulled = true;
            Ok(0)
        });

        assert!(pulled);
        assert_eq!(result, Err(SyncError::WaitingForServer));
        assert!(lib.sync_state().unwrap().last_error.is_some());
    }

    #[test]
    fn a_too_large_page_is_asked_again_at_half_size() {
        let lib = lib_with_games(0);
        let mut asked = Vec::new();

        let result = pull_with(&lib, |limit, _| {
            asked.push(limit);
            if limit > 25 {
                Err(SyncError::TooLarge)
            } else {
                Ok(pull::data(br#"{"data":{"changes":[],"cursor":"c1"}}"#).unwrap())
            }
        });

        assert_eq!(result, Ok(0));
        assert_eq!(asked, [100, 50, 25]);
        assert_eq!(lib.sync_state().unwrap().cursor.as_deref(), Some("c1"));
    }

    #[test]
    fn halving_stops_at_ten() {
        assert_eq!(smaller_limit(100), Some(50));
        assert_eq!(smaller_limit(15), Some(10));
        assert_eq!(smaller_limit(10), None);
        let lib = lib_with_games(0);

        let result = pull_with(&lib, |_, _| Err(SyncError::TooLarge));

        assert_eq!(result, Err(SyncError::TooLarge));
    }
}
