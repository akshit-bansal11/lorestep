//! The app's one sign-in session: starts and cancels the browser sign-in, keeps the access token in
//! memory, refreshes it (one refresh at a time), and moves between signed in, offline and signed
//! out. Every method blocks on the network or the credential store at most; call them off the UI
//! thread. Mirrors `makeAuth` in `extension/core/auth.js`.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, SystemTime};

use crate::auth::callback::{self, Listener};
use crate::auth::pkce::{self, STATE_BYTES, VERIFIER_BYTES};
use crate::auth::status::{Event, Status};
use crate::auth::tokens::{self, Grant, Tokens};
use crate::auth::{AuthError, RESOURCE, SCOPE, credential, endpoint, form};
use crate::launch;
use crate::net::http::{HttpError, Response};

/// Refresh when the access token has less than this left.
const REFRESH_EARLY: Duration = Duration::from_secs(60);
/// Offline: the first retry waits this long, doubling up to [`RETRY_MAX`].
const RETRY_MIN: Duration = Duration::from_secs(15);
const RETRY_MAX: Duration = Duration::from_secs(5 * 60);
const RAN_OUT: &str = "Your Lorestep sign-in ran out. Sign in again.";
const SERVER_SIGNED_OUT: &str = "Lorestep signed this PC out. Sign in again.";

/// The access token and when to stop using it. In memory only.
struct Access {
    token: String,
    expires_at: SystemTime,
}

struct Inner {
    status: Status,
    access: Option<Access>,
    /// Bumped by every sign-in, cancel and sign-out: work begun under an older value writes
    /// nothing when it finishes.
    generation: u64,
    /// Set to stop the sign-in in progress.
    cancel: Arc<AtomicBool>,
}

/// The session. Share it as `Arc<Auth>`.
pub struct Auth {
    client_id: Option<&'static str>,
    inner: Mutex<Inner>,
    /// Signalled on every status change; the offline retry waits on it.
    changed: Condvar,
    /// Held for a whole refresh, so at most one is in flight: Neon has no reuse window, and
    /// presenting an already-rotated refresh token revokes the grant (`docs/EXTENSION.md` 5).
    refresh_flight: Mutex<()>,
    notify: Box<dyn Fn(&Status) + Send + Sync>,
}

impl Auth {
    /// A session for `client_id` (`None`: sign-in unavailable in this build). `notify` gets every
    /// new status, in order; it must not call back into this `Auth`. Reads the credential store
    /// once, with no network: [`Auth::run`] does the first refresh.
    pub fn new(
        client_id: Option<&'static str>,
        notify: impl Fn(&Status) + Send + Sync + 'static,
    ) -> Self {
        // A store that cannot be read is treated as empty: the user can sign in again.
        let stored = matches!(credential::read(), Ok(Some(_)));
        Self {
            client_id,
            inner: Mutex::new(Inner {
                status: Status::initial(client_id.is_some(), stored),
                access: None,
                generation: 0,
                cancel: Arc::new(AtomicBool::new(false)),
            }),
            changed: Condvar::new(),
            refresh_flight: Mutex::new(()),
            notify: Box::new(notify),
        }
    }

    /// The current status; no network.
    pub fn status(&self) -> Status {
        self.lock().status.clone()
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Moves the status by `event` and tells `notify` and the offline retry when it changed.
    fn apply(&self, inner: &mut Inner, event: Event) {
        let next = inner.status.next(event);
        if next != inner.status {
            inner.status = next;
            self.changed.notify_all();
            (self.notify)(&inner.status);
        }
    }

    /// Ends the session the store holds: forgets the access token, deletes the refresh token
    /// (best effort: a token left behind is refused again at the next start) and signs out with
    /// `message`.
    fn end(&self, inner: &mut Inner, message: String) {
        inner.generation += 1;
        inner.access = None;
        let _ = credential::delete();
        self.apply(inner, Event::Ended { message });
    }

    /// Runs for the app's lifetime on its own thread: tries the stored refresh token once at
    /// start-up, then, whenever the session is offline, retries with a growing pause until
    /// Lorestep answers. No work and no network while signed in or signed out.
    pub fn run(&self) {
        if self.status() == Status::Checking {
            let _ = self.fresh(None);
        }
        let mut pause = RETRY_MIN;
        loop {
            drop(
                self.changed
                    .wait_while(self.lock(), |inner| {
                        !matches!(inner.status, Status::Offline { .. })
                    })
                    .unwrap_or_else(PoisonError::into_inner),
            );
            std::thread::sleep(pause);
            let _ = self.fresh(None);
            pause = if matches!(self.status(), Status::Offline { .. }) {
                (pause * 2).min(RETRY_MAX)
            } else {
                RETRY_MIN
            };
        }
    }

    /// An access token fit to send, refreshed first when under a minute is left or while offline.
    /// For Rust callers only (sync); never hand it to the page.
    pub fn access_token(&self) -> Result<String, AuthError> {
        self.fresh(None)
    }

    /// Sends a request to Lorestep as the signed-in user; `send` receives the access token. A 401
    /// refreshes once and retries; a second 401 means Lorestep ended the sign-in.
    pub fn call(
        &self,
        send: impl Fn(&str) -> Result<Response, HttpError>,
    ) -> Result<Response, AuthError> {
        let token = self.fresh(None)?;
        let res = send(&token)?;
        if res.status != 401 {
            return Ok(res);
        }
        let token = self.fresh(Some(&token))?;
        let again = send(&token)?;
        if again.status == 401 {
            let mut inner = self.lock();
            self.end(&mut inner, SERVER_SIGNED_OUT.to_owned());
        }
        Ok(again)
    }

    /// The cached access token, unless it is `stale` (a 401 just answered it), near expiry, or the
    /// session is offline; else a refresh. Single flight: concurrent callers wait for the one
    /// refresh, then reuse its token. The stored refresh token is read inside the flight, so a
    /// caller never presents one another refresh already spent.
    fn fresh(&self, stale: Option<&str>) -> Result<String, AuthError> {
        let client_id = self.client_id.ok_or(AuthError::Unconfigured)?;
        let _flight = self
            .refresh_flight
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let (generation, stored) = {
            let mut inner = self.lock();
            if !inner.status.has_session() {
                return Err(AuthError::SignedOut);
            }
            if let (Status::SignedIn { .. }, Some(access)) = (&inner.status, &inner.access) {
                let usable = SystemTime::now() + REFRESH_EARLY < access.expires_at;
                if usable && stale != Some(access.token.as_str()) {
                    return Ok(access.token.clone());
                }
            }
            let stored = match credential::read() {
                Ok(Some(stored)) => stored,
                Ok(None) => {
                    self.end(&mut inner, RAN_OUT.to_owned());
                    return Err(AuthError::SignedOut);
                }
                // A store that failed to answer keeps the token: only NOT_FOUND (above) or a refused
                // refresh (invalid_grant, below) ends the session.
                Err(e) => return Err(e),
            };
            (inner.generation, stored)
        };
        let grant = Grant::Refresh {
            refresh_token: &stored.refresh_token,
        };
        let result = tokens::request_tokens(&grant, client_id);

        let mut inner = self.lock();
        if inner.generation != generation {
            // Signed out (or in again) meanwhile: this answer belongs to a session that ended.
            return Err(AuthError::SignedOut);
        }
        match result {
            Ok(t) => {
                // Rotation spent the old refresh token: the new one is stored before any use.
                if let Err(e) = credential::write(&t.refresh_token, &stored.email) {
                    self.end(&mut inner, e.to_string());
                    return Err(e);
                }
                inner.access = Some(Access {
                    token: t.access_token.clone(),
                    expires_at: t.expires_at,
                });
                self.apply(
                    &mut inner,
                    Event::Refreshed {
                        email: stored.email,
                    },
                );
                Ok(t.access_token)
            }
            Err(AuthError::Revoked) => {
                self.end(&mut inner, AuthError::Revoked.to_string());
                Err(AuthError::Revoked)
            }
            // Unreachable, a 5xx, or an answer Codex can't read: keep the refresh token.
            Err(e) => {
                inner.access = None;
                self.apply(
                    &mut inner,
                    Event::Unreachable {
                        email: stored.email,
                    },
                );
                Err(e)
            }
        }
    }

    /// Opens the Lorestep sign-in in the system browser and waits (up to 5 minutes) for it to
    /// come back. Does nothing unless signed out or after an error; the outcome is the status.
    pub fn sign_in(&self) {
        let Some(client_id) = self.client_id else {
            return;
        };
        let (generation, cancel) = {
            let mut inner = self.lock();
            let before = inner.status.clone();
            self.apply(&mut inner, Event::Started);
            if inner.status == before {
                return;
            }
            inner.generation += 1;
            inner.cancel = Arc::new(AtomicBool::new(false));
            (inner.generation, Arc::clone(&inner.cancel))
        };
        let result = browser_sign_in(client_id, &cancel);

        let mut inner = self.lock();
        if inner.generation != generation {
            return; // cancelled or signed out meanwhile
        }
        let event = match result {
            Ok((t, email)) => match credential::write(&t.refresh_token, &email) {
                Ok(()) => {
                    inner.access = Some(Access {
                        token: t.access_token,
                        expires_at: t.expires_at,
                    });
                    Event::SignedIn { email }
                }
                Err(e) => Event::Failed {
                    message: e.to_string(),
                },
            },
            Err(AuthError::Cancelled) => Event::Cancelled,
            Err(e) => Event::Failed {
                message: e.to_string(),
            },
        };
        self.apply(&mut inner, event);
    }

    /// Stops the sign-in in progress; nothing is stored.
    pub fn cancel_sign_in(&self) {
        let mut inner = self.lock();
        if inner.status == Status::SigningIn {
            inner.cancel.store(true, Ordering::SeqCst);
            inner.generation += 1;
            self.apply(&mut inner, Event::Cancelled);
        }
    }

    /// Forgets the access token and deletes the stored refresh token. No request: Neon Auth
    /// documents no revocation endpoint (`docs/EXTENSION.md`, "Sign out"), so the grant ends when
    /// its refresh token expires. If the store refuses the delete, the status says so: the next
    /// start would otherwise sign back in without a word.
    pub fn sign_out(&self) {
        let mut inner = self.lock();
        inner.cancel.store(true, Ordering::SeqCst);
        inner.generation += 1;
        inner.access = None;
        let event = match credential::delete() {
            Err(e) if inner.status.has_session() => Event::Ended {
                message: format!("Signed out, but the saved sign-in couldn't be deleted. {e}"),
            },
            _ => Event::SignedOut,
        };
        self.apply(&mut inner, event);
    }
}

/// The authorize URL the browser opens.
fn authorize_url(client_id: &str, redirect_uri: &str, state: &str, challenge: &str) -> String {
    let query = form::encode(&[
        ("response_type", "code"),
        ("client_id", client_id),
        ("redirect_uri", redirect_uri),
        ("scope", SCOPE),
        ("resource", RESOURCE),
        ("state", state),
        ("code_challenge", challenge),
        ("code_challenge_method", "S256"),
    ]);
    format!("{}?{query}", endpoint("authorize"))
}

/// One browser round trip: PKCE, the loopback listener, the authorize URL, the code exchange and
/// the userinfo email.
fn browser_sign_in(client_id: &str, cancel: &AtomicBool) -> Result<(Tokens, String), AuthError> {
    let state = pkce::random_string(STATE_BYTES)?;
    let verifier = pkce::random_string(VERIFIER_BYTES)?;
    let challenge = pkce::challenge(&verifier)?;
    let listener = Listener::bind()?;
    let url = authorize_url(client_id, listener.redirect_uri(), &state, &challenge);
    launch::open_uri(&url).map_err(|_| AuthError::Browser)?;
    let code = listener.wait(&state, &|| cancel.load(Ordering::SeqCst), callback::TIMEOUT)?;
    let grant = Grant::Code {
        code: &code,
        verifier: &verifier,
        redirect_uri: listener.redirect_uri(),
    };
    let tokens = tokens::request_tokens(&grant, client_id).map_err(|e| match e {
        // A refused code is a failed sign-in, not an ended one.
        AuthError::Revoked => AuthError::Provider("invalid_grant".to_owned()),
        other => other,
    })?;
    let email = tokens::userinfo_email(&tokens.access_token);
    Ok((tokens, email))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_authorize_url_carries_every_parameter_encoded() {
        let url = authorize_url("client", "http://127.0.0.1:5000/callback", "st", "ch");
        assert_eq!(
            url,
            "https://ep-noisy-king-bbgaaffj.neonauth.c-15.us-east-1.aws.neon.tech/neondb/auth\
             /oauth2/authorize?response_type=code&client_id=client\
             &redirect_uri=http%3A%2F%2F127.0.0.1%3A5000%2Fcallback\
             &scope=openid%20email%20offline_access\
             &resource=https%3A%2F%2Florestep.akshitbansal.dev%2Fapi%2Fv1%2Fsync\
             &state=st&code_challenge=ch&code_challenge_method=S256"
        );
    }

    #[test]
    fn an_unconfigured_build_never_signs_in_or_refreshes() {
        let auth = Auth::new(None, |_| {});
        assert_eq!(auth.status(), Status::Unconfigured);
        auth.sign_in();
        assert_eq!(auth.status(), Status::Unconfigured);
        assert!(matches!(auth.access_token(), Err(AuthError::Unconfigured)));
    }
}
