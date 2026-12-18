//! One sync run against Lorestep: push every queued change in batches, then pull everything new
//! since the cursor and merge it. Blocking: call it off the UI thread. The access token is only
//! ever an `Authorization` header here; no error carries it, a URL or a body.
use std::time::Duration;

use serde::de::DeserializeOwned;

use crate::auth::AuthError;
use crate::auth::form;
use crate::auth::session::Auth;
use crate::library::Library;
use crate::net::http::{self, HttpError, Method, Request, Response};
use crate::sync::marks::{self, MAX_MARKS};
use crate::sync::pull::{self, PullPage, PushOutcome};
use crate::sync::timing::{now_ms, retry_after};

/// Lorestep's sync API.
pub const API_BASE: &str = "https://lorestep.akshitbansal.dev/api/v1/sync";
/// Entries per pull page (`SYNC_LIMITS.pullMax`).
const PULL_LIMIT: usize = 500;
/// Pages per run; the next run carries on from the cursor.
const MAX_PULL_PAGES: usize = 20;
/// Queued games read per run; the next run sends the rest.
const MAX_PUSH_PER_RUN: usize = MAX_MARKS * 25;
/// The wait after a 429 that names none.
const DEFAULT_RATE_WAIT: Duration = Duration::from_secs(60);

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
    Refused { status: u16, message: String },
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
    /// Pulled entries that changed a local row.
    pub pulled: usize,
    /// Epoch ms when the run finished.
    pub at: i64,
}

/// Pushes, then pulls. Records the outcome (or the error) in `sync_state`.
pub fn sync_once(library: &Library, auth: &Auth) -> Result<SyncOutcome, SyncError> {
    let result = push(library, auth).and_then(|pushed| {
        let pulled = pull_all(library, auth)?;
        let at = now_ms();
        library.record_push(at)?;
        Ok(SyncOutcome { pushed, pulled, at })
    });
    if let Err(e) = &result {
        // A failure to record the failure leaves the previous message; the status event still
        // carries this one.
        let _ = library.record_sync_error(&e.to_string());
    }
    result
}

/// Sends every queued change; clears each batch's marks as Lorestep accepts them.
fn push(library: &Library, auth: &Auth) -> Result<usize, SyncError> {
    let changes = library.pending_changes(MAX_PUSH_PER_RUN)?;
    let outgoing = changes.iter().filter_map(marks::mark_for).collect();
    let mut pushed = 0;
    for batch in marks::batches(outgoing) {
        let body = marks::push_body(&batch).map_err(|_| SyncError::BadAnswer)?;
        let outcome: PushOutcome = call(auth, Method::Post, &format!("{API_BASE}/push"), &body)?;
        let accepted = outcome.accepted();
        let done: Vec<&marks::Outgoing> = batch
            .iter()
            .filter(|o| accepted.contains(&(o.mark.platform, o.mark.platform_id.as_str())))
            .collect();
        // Game id 0 is a removed hand-made game (`Library::pending_changes`).
        let (removals, changes): (Vec<&&marks::Outgoing>, Vec<&&marks::Outgoing>) =
            done.iter().partition(|o| o.clears.0 == 0);
        library.clear_changes(&changes.iter().map(|o| o.clears).collect::<Vec<_>>())?;
        library.clear_removals(
            &removals
                .iter()
                .map(|o| (o.mark.platform_id.as_str(), o.clears.1))
                .collect::<Vec<_>>(),
        )?;
        pushed += done.len();
    }
    Ok(pushed)
}

/// Pulls pages of game entries from the stored cursor until a short page, and merges each.
fn pull_all(library: &Library, auth: &Auth) -> Result<usize, SyncError> {
    let limit = PULL_LIMIT.to_string();
    let mut changed = 0;
    for _ in 0..MAX_PULL_PAGES {
        let cursor = library.sync_state()?.cursor;
        let mut query = vec![("kinds", "game"), ("limit", limit.as_str())];
        if let Some(since) = cursor.as_deref() {
            query.push(("since", since));
        }
        let url = format!("{API_BASE}?{}", form::encode(&query));
        let page: PullPage = call(auth, Method::Get, &url, &[])?;
        changed += library.apply_remote(&page.games(), page.cursor.as_deref(), now_ms())?;
        if page.len() < PULL_LIMIT {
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
        status => Err(SyncError::Refused {
            status,
            message: pull::error(&res.body)
                .map_or_else(|| "no reason given".to_owned(), |e| e.message),
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn response(status: u16, retry_after: Option<&str>, body: &str) -> Response {
        Response {
            status,
            retry_after: retry_after.map(str::to_owned),
            body: body.as_bytes().to_vec(),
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
            Err(SyncError::Refused {
                status: 400,
                message: "Check each mark.".to_owned()
            })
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
    }
}
