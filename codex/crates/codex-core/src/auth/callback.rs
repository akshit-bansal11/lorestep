//! The loopback redirect (RFC 8252 7.3): an HTTP listener on 127.0.0.1 only, on the first free
//! port of [`PORTS`], that waits for the browser to bring back the authorization code. It ends on exactly one
//! request carrying this sign-in's `state`; anything else is answered and ignored, so a stray or
//! hostile request cannot end or hijack the sign-in.

use std::io::{self, Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::time::{Duration, Instant};

use crate::auth::tokens::is_token;
use crate::auth::{AUTH_BASE, AuthError, form};

/// The loopback ports tried, in order; the first free one is the redirect URI's port. Fixed (not
/// ephemeral) until Neon is confirmed to accept any loopback port (RFC 8252 7.3); each must be
/// registered with the Codex OAuth client.
pub const PORTS: std::ops::RangeInclusive<u16> = 47821..=47830;
/// The path the provider redirects to.
pub const CALLBACK_PATH: &str = "/callback";
/// How long a sign-in waits for the browser.
pub const TIMEOUT: Duration = Duration::from_secs(5 * 60);
/// ponytail: the wait polls a non-blocking socket; a cancel lands within this.
const POLL: Duration = Duration::from_millis(100);
const IO_TIMEOUT: Duration = Duration::from_secs(2);
const MAX_REQUEST_HEAD: usize = 16 * 1024;
/// The most one connection may take to send its request head, however slowly it trickles in, so
/// one client cannot hold the single-threaded listener.
const CONNECTION_DEADLINE: Duration = Duration::from_secs(10);
const MAX_ERROR_CODE: usize = 64;

/// What one request to the listener means.
#[derive(Debug, PartialEq, Eq)]
pub enum Callback {
    /// Not a `GET` of the callback path (a favicon, say): answered 404 and ignored.
    NotFound,
    /// No, a repeated or another `state`: answered 400 and ignored.
    StateMismatch,
    /// This sign-in's code.
    Code(String),
    /// The user pressed Deny (`access_denied`).
    Denied,
    /// The provider's `error`, reduced to a safe code; or `missing_code`, `issuer_mismatch`.
    Error(String),
}

/// The bound listener and the redirect URI that points at it.
pub struct Listener {
    socket: TcpListener,
    redirect_uri: String,
}

impl Listener {
    /// Binds 127.0.0.1 on the first free port of [`PORTS`]. Never any other interface.
    pub fn bind() -> Result<Self, AuthError> {
        let mut last = io::ErrorKind::AddrInUse;
        let socket = PORTS
            .clone()
            .find_map(|port| {
                TcpListener::bind((Ipv4Addr::LOCALHOST, port))
                    .map_err(|e| last = e.kind())
                    .ok()
            })
            .ok_or(AuthError::Listener(last))?;
        socket
            .set_nonblocking(true)
            .map_err(|e| AuthError::Listener(e.kind()))?;
        let port = socket
            .local_addr()
            .map_err(|e| AuthError::Listener(e.kind()))?
            .port();
        Ok(Self {
            socket,
            redirect_uri: format!("http://127.0.0.1:{port}{CALLBACK_PATH}"),
        })
    }

    /// `http://127.0.0.1:<port>/callback`, as sent to the provider.
    pub fn redirect_uri(&self) -> &str {
        &self.redirect_uri
    }

    /// Waits for the request carrying `state` and returns its code. Ends early with
    /// [`AuthError::Cancelled`] once `cancelled()` is true, or [`AuthError::TimedOut`] after
    /// `timeout`.
    pub fn wait(
        &self,
        state: &str,
        cancelled: &dyn Fn() -> bool,
        timeout: Duration,
    ) -> Result<String, AuthError> {
        let deadline = Instant::now() + timeout;
        loop {
            if cancelled() {
                return Err(AuthError::Cancelled);
            }
            if Instant::now() >= deadline {
                return Err(AuthError::TimedOut);
            }
            match self.socket.accept() {
                Ok((stream, peer)) if peer.ip().is_loopback() => {
                    if let Some(result) = answer(stream, state) {
                        return result;
                    }
                }
                // Not reachable while bound to 127.0.0.1; dropped unanswered if it ever is.
                Ok(_) => {}
                // WouldBlock, or a connection reset before it was accepted: wait and look again.
                Err(_) => std::thread::sleep(POLL),
            }
        }
    }
}

/// Reads one request, answers it, and returns what it ends the sign-in with, if anything.
fn answer(mut stream: TcpStream, state: &str) -> Option<Result<String, AuthError>> {
    let line = read_request_line(&mut stream).ok()?;
    let callback = parse_request_line(&line, state);
    let (status, text, outcome) = match callback {
        Callback::NotFound => ("404 Not Found", "Not found.", None),
        Callback::StateMismatch => (
            "400 Bad Request",
            "This sign-in link isn't the one Lorestep Codex is waiting for. \
             Start the sign-in again from Lorestep Codex.",
            None,
        ),
        Callback::Code(code) => (
            "200 OK",
            "You're signed in. You can close this tab and return to Lorestep Codex.",
            Some(Ok(code)),
        ),
        Callback::Denied => (
            "200 OK",
            "Sign-in was cancelled. You can close this tab.",
            Some(Err(AuthError::Cancelled)),
        ),
        Callback::Error(code) => (
            "200 OK",
            "Sign-in didn't finish. You can close this tab and try again in Lorestep Codex.",
            Some(Err(AuthError::Provider(code))),
        ),
    };
    // The browser may already have gone; the outcome stands either way.
    let _ = stream.write_all(page(status, text).as_bytes());
    outcome
}

/// The request line (`GET /callback?... HTTP/1.1`). The whole head is read, with a size cap and
/// a timeout, so closing the socket never resets it with request bytes still unread.
fn read_request_line(stream: &mut TcpStream) -> io::Result<String> {
    // An accepted socket inherits the listener's non-blocking mode on Windows.
    stream.set_nonblocking(false)?;
    stream.set_write_timeout(Some(IO_TIMEOUT))?;
    let deadline = Instant::now() + CONNECTION_DEADLINE;
    let mut buffer = Vec::new();
    let mut chunk = [0_u8; 1024];
    while !buffer.windows(4).any(|w| w == b"\r\n\r\n") {
        let left = deadline.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err(io::ErrorKind::TimedOut.into());
        }
        stream.set_read_timeout(Some(left.min(IO_TIMEOUT)))?;
        let n = stream.read(&mut chunk)?;
        if n == 0 || buffer.len() + n > MAX_REQUEST_HEAD {
            return Err(io::ErrorKind::InvalidData.into());
        }
        buffer.extend_from_slice(&chunk[..n]);
    }
    let text = String::from_utf8(buffer).map_err(|_| io::ErrorKind::InvalidData)?;
    Ok(text.lines().next().unwrap_or_default().to_owned())
}

/// What the request line `line` means for a sign-in waiting on `expected_state`.
pub fn parse_request_line(line: &str, expected_state: &str) -> Callback {
    let mut parts = line.split(' ');
    let (Some("GET"), Some(target), Some(version), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return Callback::NotFound;
    };
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    if path != CALLBACK_PATH || !version.starts_with("HTTP/1.") {
        return Callback::NotFound;
    }
    let Some(pairs) = form::decode(query) else {
        return Callback::StateMismatch;
    };
    match single(&pairs, "state") {
        Ok(Some(state)) if same(state, expected_state) => {}
        _ => return Callback::StateMismatch,
    }
    // RFC 9207: when the provider names itself, it must be the one Codex asked.
    match single(&pairs, "iss") {
        Ok(None) => {}
        Ok(Some(iss)) if iss == AUTH_BASE => {}
        _ => return Callback::Error("issuer_mismatch".to_owned()),
    }
    match single(&pairs, "error") {
        Ok(None) => {}
        Ok(Some("access_denied")) => return Callback::Denied,
        Ok(Some(code)) => return Callback::Error(safe_code(code)),
        Err(()) => return Callback::Error("invalid_request".to_owned()),
    }
    match single(&pairs, "code") {
        Ok(Some(code)) if is_token(code) => Callback::Code(code.to_owned()),
        _ => Callback::Error("missing_code".to_owned()),
    }
}

/// The one value of `name`; `Err` when it appears more than once (RFC 6749 3.1).
fn single<'a>(pairs: &'a [(String, String)], name: &str) -> Result<Option<&'a str>, ()> {
    let mut found = pairs
        .iter()
        .filter(|(k, _)| k == name)
        .map(|(_, v)| v.as_str());
    match (found.next(), found.next()) {
        (value, None) => Ok(value),
        _ => Err(()),
    }
}

/// Equal strings, compared without an early exit.
fn same(a: &str, b: &str) -> bool {
    a.len() == b.len()
        && a.bytes()
            .zip(b.bytes())
            .fold(0, |acc, (x, y)| acc | (x ^ y))
            == 0
}

/// A provider error code fit to show: letters, digits and `_` only, else `unknown_error`.
fn safe_code(code: &str) -> String {
    let ok = (1..=MAX_ERROR_CODE).contains(&code.len())
        && code.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_');
    if ok { code } else { "unknown_error" }.to_owned()
}

/// A small page that loads nothing, so the callback URL (and its code) never leaks onward.
fn page(status: &str, text: &str) -> String {
    let body = format!(
        "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\">\
         <meta name=\"viewport\" content=\"width=device-width\">\
         <title>Lorestep Codex</title>\
         <body style=\"font:16px system-ui,sans-serif;margin:48px\"><p>{text}</p></body></html>"
    );
    format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: text/html; charset=utf-8\r\n\
         Content-Length: {}\r\n\
         Cache-Control: no-store\r\n\
         Referrer-Policy: no-referrer\r\n\
         Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'\r\n\
         X-Content-Type-Options: nosniff\r\n\
         Connection: close\r\n\r\n{body}",
        body.len()
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    const STATE: &str = "s7AtE";

    fn line(query: &str) -> String {
        format!("GET /callback?{query} HTTP/1.1")
    }

    #[test]
    fn a_matching_state_and_code_is_the_code() {
        assert_eq!(
            parse_request_line(&line("code=abc-123&state=s7AtE"), STATE),
            Callback::Code("abc-123".to_owned())
        );
        let iss = form::encode(&[("code", "c"), ("state", STATE), ("iss", AUTH_BASE)]);
        assert_eq!(
            parse_request_line(&line(&iss), STATE),
            Callback::Code("c".to_owned())
        );
    }

    #[test]
    fn a_wrong_missing_or_repeated_state_is_ignored() {
        for query in [
            "code=abc&state=other",
            "code=abc",
            "code=abc&state=",
            "code=abc&state=s7AtE&state=s7AtE",
            "code=abc&state=s7AtEx",
            "code=abc&state=%zz",
            "error=access_denied&state=nope",
        ] {
            assert_eq!(
                parse_request_line(&line(query), STATE),
                Callback::StateMismatch,
                "{query}"
            );
        }
    }

    #[test]
    fn error_params_end_the_sign_in() {
        assert_eq!(
            parse_request_line(&line("error=access_denied&state=s7AtE"), STATE),
            Callback::Denied
        );
        assert_eq!(
            parse_request_line(&line("error=server_error&state=s7AtE&code=abc"), STATE),
            Callback::Error("server_error".to_owned())
        );
        assert_eq!(
            parse_request_line(&line("error=%3Cscript%3E&state=s7AtE"), STATE),
            Callback::Error("unknown_error".to_owned())
        );
        assert_eq!(
            parse_request_line(
                &line("code=c&state=s7AtE&iss=https%3A%2F%2Fevil.test"),
                STATE
            ),
            Callback::Error("issuer_mismatch".to_owned())
        );
    }

    #[test]
    fn a_missing_empty_or_repeated_code_is_missing_code() {
        for query in [
            "state=s7AtE",
            "state=s7AtE&code=",
            "state=s7AtE&code=a&code=b",
        ] {
            assert_eq!(
                parse_request_line(&line(query), STATE),
                Callback::Error("missing_code".to_owned()),
                "{query}"
            );
        }
    }

    #[test]
    fn other_requests_are_not_found() {
        for request in [
            "GET /favicon.ico HTTP/1.1",
            "POST /callback?code=a&state=s7AtE HTTP/1.1",
            "GET /callbackx?code=a&state=s7AtE HTTP/1.1",
            "GET /callback?code=a&state=s7AtE",
            "GET /callback?code=a&state=s7AtE HTTP/1.1 extra",
            "",
        ] {
            assert_eq!(
                parse_request_line(request, STATE),
                Callback::NotFound,
                "{request}"
            );
        }
    }

    #[test]
    fn the_listener_binds_loopback_and_takes_one_valid_callback() {
        let listener = Listener::bind().unwrap();
        let uri = listener.redirect_uri().to_owned();
        let port: u16 = uri
            .strip_prefix("http://127.0.0.1:")
            .and_then(|rest| rest.strip_suffix(CALLBACK_PATH))
            .unwrap()
            .parse()
            .unwrap();
        let client = std::thread::spawn(move || {
            for target in [
                "/favicon.ico",
                "/callback?code=x&state=wrong",
                "/callback?code=good&state=s7AtE",
            ] {
                let mut s = TcpStream::connect(("127.0.0.1", port)).unwrap();
                write!(s, "GET {target} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n").unwrap();
                let mut reply = String::new();
                s.read_to_string(&mut reply).unwrap();
                assert!(reply.starts_with("HTTP/1.1 "), "{reply}");
            }
        });
        let code = listener.wait(STATE, &|| false, Duration::from_secs(10));
        client.join().unwrap();
        assert_eq!(code.unwrap(), "good");
    }

    #[test]
    fn the_wait_ends_on_cancel_and_on_timeout() {
        let listener = Listener::bind().unwrap();
        assert!(matches!(
            listener.wait(STATE, &|| true, TIMEOUT),
            Err(AuthError::Cancelled)
        ));
        assert!(matches!(
            listener.wait(STATE, &|| false, Duration::ZERO),
            Err(AuthError::TimedOut)
        ));
    }
}
