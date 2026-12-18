//! Signing in to Lorestep: OAuth 2.1 authorization code + PKCE with Neon Auth as the provider,
//! the same flow as Lorestep for Chrome (`extension/core/auth.js`, `docs/EXTENSION.md`), with the
//! system browser and a loopback redirect (RFC 8252 7.3) in place of `launchWebAuthFlow`.
//! Tokens leave this module only as an `Authorization` header, a token-endpoint form body, or the
//! access token [`session::Auth`] hands to Rust callers; they are never logged and never sent
//! to the WebView. The refresh token is kept only in Windows Credential Manager.

pub mod callback;
pub mod credential;
pub mod form;
pub mod pkce;
pub mod session;
pub mod status;
pub mod tokens;

use std::io;

use crate::net::http::HttpError;

/// Neon Auth's base URL: the issuer, and home of the authorize, token and userinfo endpoints.
/// Called directly, never through Lorestep's `/api/auth` proxy, which follows redirects
/// (`docs/EXTENSION.md`, "Sign-in").
pub const AUTH_BASE: &str =
    "https://ep-noisy-king-bbgaaffj.neonauth.c-15.us-east-1.aws.neon.tech/neondb/auth";
/// The access token's audience, sent on both token requests; without it Neon issues an opaque
/// token Lorestep cannot verify.
pub const RESOURCE: &str = "https://lorestep.akshitbansal.dev/api/v1/sync";
/// `offline_access` is what returns a refresh token; `email` lets userinfo name the account.
pub const SCOPE: &str = "openid email offline_access";
/// Codex's public OAuth client id (not a secret: PKCE protects the code exchange), set at build
/// time from the `CODEX_OAUTH_CLIENT_ID` environment variable. See [`client_id`].
pub const CODEX_OAUTH_CLIENT_ID: Option<&str> = option_env!("CODEX_OAUTH_CLIENT_ID");

/// The client id this build signs in with; `None` (sign-in unavailable) when it was built
/// without one.
pub fn client_id() -> Option<&'static str> {
    CODEX_OAUTH_CLIENT_ID.filter(|id| !id.trim().is_empty())
}

/// One of the provider's OAuth endpoints: `authorize`, `token` or `userinfo`.
pub fn endpoint(name: &str) -> String {
    format!("{AUTH_BASE}/oauth2/{name}")
}

/// Why a sign-in step failed. `Display` is safe to show: it never holds a token or code.
#[derive(Debug, thiserror::Error)]
pub enum AuthError {
    #[error("Sign-in isn't configured in this build.")]
    Unconfigured,
    #[error("Lorestep can't be reached. Check your connection and try again.")]
    Unreachable,
    #[error("Your Lorestep sign-in ended. Sign in again.")]
    Revoked,
    #[error("Lorestep's sign-in service answered {0}. Try again later.")]
    Server(u16),
    #[error("Lorestep's sign-in service sent an answer Codex can't read. Try again later.")]
    BadAnswer,
    #[error("Couldn't reach Lorestep's sign-in service: {0}.")]
    Http(HttpError),
    #[error("Sign-in was cancelled.")]
    Cancelled,
    #[error("Sign-in timed out. Try again.")]
    TimedOut,
    #[error("Lorestep couldn't sign you in ({0}). Try again.")]
    Provider(String),
    #[error("Codex couldn't wait for the browser to come back ({0}).")]
    Listener(io::ErrorKind),
    #[error("Codex couldn't open your browser.")]
    Browser,
    #[error("Windows couldn't make the random numbers sign-in needs.")]
    Crypto,
    #[error("Windows Credential Manager couldn't keep your sign-in (error {0}).")]
    Credential(u32),
    #[error("Not signed in.")]
    SignedOut,
}

impl From<HttpError> for AuthError {
    /// A network failure is [`AuthError::Unreachable`]; anything else keeps its cause.
    fn from(e: HttpError) -> Self {
        match e {
            HttpError::Network(_) => Self::Unreachable,
            other => Self::Http(other),
        }
    }
}
