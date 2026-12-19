//! A minimal HTTPS client on WinHTTP. https only; never follows a redirect, so a code or token
//! never travels to a URL it was not sent to; sends no cookies and no Windows credentials; times
//! out; caps the response body. Blocking: call it off the UI thread.
//! ponytail: one WinHTTP session per request; keep a shared session if request volume grows.

use std::ffi::c_void;
use std::time::{Duration, Instant};

use windows::Win32::Foundation::GetLastError;
use windows::Win32::Networking::WinHttp::{
    WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_DISABLE_AUTHENTICATION, WINHTTP_DISABLE_COOKIES,
    WINHTTP_DISABLE_REDIRECTS, WINHTTP_FLAG_REFRESH, WINHTTP_FLAG_SECURE,
    WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2, WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3,
    WINHTTP_OPTION_DISABLE_FEATURE, WINHTTP_OPTION_REDIRECT_POLICY,
    WINHTTP_OPTION_REDIRECT_POLICY_NEVER, WINHTTP_OPTION_SECURE_PROTOCOLS,
    WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_QUERY_RETRY_AFTER, WINHTTP_QUERY_STATUS_CODE,
    WinHttpCloseHandle, WinHttpConnect, WinHttpOpen, WinHttpOpenRequest, WinHttpQueryHeaders,
    WinHttpReadData, WinHttpReceiveResponse, WinHttpSendRequest, WinHttpSetOption,
    WinHttpSetTimeouts,
};
use windows::core::PCWSTR;

use crate::launch::wide;

/// The largest response body read; a longer one is [`HttpError::TooLarge`].
pub const MAX_BODY_BYTES: usize = 1024 * 1024;

const USER_AGENT: &str = concat!("LorestepCodex/", env!("CARGO_PKG_VERSION"));
const RESOLVE_TIMEOUT_MS: i32 = 10_000;
const CONNECT_TIMEOUT_MS: i32 = 10_000;
const SEND_TIMEOUT_MS: i32 = 15_000;
const RECEIVE_TIMEOUT_MS: i32 = 20_000;
/// The whole request, checked between steps: the per-step timeouts above add up to under it, and
/// a body still trickling in past it is abandoned, so no caller (such as the single-flight token
/// refresh) waits on one request for much longer than this.
const REQUEST_DEADLINE: Duration = Duration::from_secs(60);
/// `ERROR_WINHTTP_TIMEOUT`, reported when [`REQUEST_DEADLINE`] passes.
const TIMED_OUT: u32 = 12_002;
const READ_CHUNK: usize = 16 * 1024;
const RETRY_AFTER_CHARS: usize = 128;

/// The request methods Codex uses.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Method {
    Get,
    Post,
}

impl Method {
    fn verb(self) -> &'static str {
        match self {
            Self::Get => "GET",
            Self::Post => "POST",
        }
    }
}

/// One request. No `Debug`: headers may hold a bearer token and the body a refresh token.
pub struct Request<'a> {
    pub method: Method,
    /// An `https://` URL; anything else is refused before any network access.
    pub url: &'a str,
    /// Name and value pairs; neither may contain CR, LF or (in the name) a colon.
    pub headers: &'a [(&'a str, &'a str)],
    /// Sent as is; empty for none.
    pub body: &'a [u8],
}

/// A non-redirect response. No `Debug`: a token endpoint's body holds tokens.
pub struct Response {
    pub status: u16,
    /// The `Retry-After` header as sent, if any (seconds or an HTTP date).
    pub retry_after: Option<String>,
    /// At most [`MAX_BODY_BYTES`].
    pub body: Vec<u8>,
}

/// Why a request failed. Never carries a URL, header or body, so it is safe to log and show.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum HttpError {
    #[error("only https:// URLs are allowed")]
    InsecureUrl,
    #[error("the URL is not valid")]
    InvalidUrl,
    #[error("a request header is not valid")]
    InvalidHeader,
    #[error("the server answered with a redirect ({0}), which Codex never follows")]
    Redirect(u16),
    #[error("the server's answer is larger than {MAX_BODY_BYTES} bytes")]
    TooLarge,
    #[error("the server's answer is not valid HTTP")]
    BadResponse,
    /// DNS, connect, TLS, timeout or a dropped connection; the WinHTTP / Win32 error code.
    #[error("the network request failed (error {0})")]
    Network(u32),
}

/// Host, port and path of an `https://` URL.
#[derive(Debug, PartialEq, Eq)]
struct Target<'a> {
    host: &'a str,
    port: u16,
    path: String,
}

fn parse_url(url: &str) -> Result<Target<'_>, HttpError> {
    let rest = url.strip_prefix("https://").ok_or(HttpError::InsecureUrl)?;
    if url
        .bytes()
        .any(|b| b <= b' ' || b == 0x7f || b == b'#' || b == b'\\')
    {
        return Err(HttpError::InvalidUrl);
    }
    let split = rest.find(['/', '?']).unwrap_or(rest.len());
    let (authority, path) = rest.split_at(split);
    if authority.contains(['@', '[', ']']) {
        return Err(HttpError::InvalidUrl);
    }
    let (host, port) = match authority.split_once(':') {
        Some((host, port)) => (
            host,
            port.parse::<u16>()
                .ok()
                .filter(|&p| p != 0)
                .ok_or(HttpError::InvalidUrl)?,
        ),
        None => (authority, 443),
    };
    if host.is_empty() {
        return Err(HttpError::InvalidUrl);
    }
    let path = if path.starts_with('/') {
        path.to_owned()
    } else {
        format!("/{path}")
    };
    Ok(Target { host, port, path })
}

/// `Name: value\r\n` lines for WinHTTP, refusing anything that could inject another header.
fn header_block(headers: &[(&str, &str)]) -> Result<String, HttpError> {
    let mut block = String::new();
    for (name, value) in headers {
        let breaks = |s: &str| s.contains(['\r', '\n', '\0']);
        if name.is_empty() || name.contains(':') || breaks(name) || breaks(value) {
            return Err(HttpError::InvalidHeader);
        }
        block.push_str(name);
        block.push_str(": ");
        block.push_str(value);
        block.push_str("\r\n");
    }
    Ok(block)
}

/// A 3xx is refused: following it could carry a code or token to another URL.
fn reject_redirect(status: u16) -> Result<u16, HttpError> {
    if (300..400).contains(&status) {
        Err(HttpError::Redirect(status))
    } else {
        Ok(status)
    }
}

/// The Win32 code inside an HRESULT from a failed WinHTTP call.
fn network(e: windows::core::Error) -> HttpError {
    HttpError::Network((e.code().0 as u32) & 0xFFFF)
}

/// A WinHTTP handle, closed on drop.
struct Handle(*mut c_void);

impl Handle {
    fn new(raw: *mut c_void) -> Result<Self, HttpError> {
        if raw.is_null() {
            // SAFETY: reads the calling thread's last-error value, set by the call that just failed.
            Err(HttpError::Network(unsafe { GetLastError() }.0))
        } else {
            Ok(Self(raw))
        }
    }

    fn set_u32(&self, option: u32, value: u32) -> Result<(), HttpError> {
        let bytes = value.to_ne_bytes();
        // SAFETY: `self.0` is a live handle; `bytes` outlives the call.
        unsafe { WinHttpSetOption(Some(self.0.cast_const()), option, Some(bytes.as_slice())) }
            .map_err(network)
    }
}

impl Drop for Handle {
    fn drop(&mut self) {
        // SAFETY: `self.0` came from WinHTTP, is non-null and is closed exactly once, here.
        // A failed close leaks one handle and nothing else, so its result is not needed.
        let _ = unsafe { WinHttpCloseHandle(self.0) };
    }
}

/// Sends `req` and reads the whole answer. A 3xx is [`HttpError::Redirect`]; every other status is
/// returned for the caller to judge.
pub fn send(req: &Request<'_>) -> Result<Response, HttpError> {
    let deadline = Instant::now() + REQUEST_DEADLINE;
    let target = parse_url(req.url)?;
    let headers: Vec<u16> = header_block(req.headers)?.encode_utf16().collect();
    let body_len = u32::try_from(req.body.len()).map_err(|_| HttpError::TooLarge)?;
    let agent = wide(USER_AGENT);
    let host = wide(target.host);
    let verb = wide(req.method.verb());
    let path = wide(&target.path);

    // SAFETY: every string is NUL-terminated and outlives the call; null proxy strings ask for
    // the system's proxy settings.
    let session = Handle::new(unsafe {
        WinHttpOpen(
            PCWSTR(agent.as_ptr()),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            PCWSTR::null(),
            PCWSTR::null(),
            0,
        )
    })?;
    let tls = WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2 | WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3;
    if session
        .set_u32(WINHTTP_OPTION_SECURE_PROTOCOLS, tls)
        .is_err()
    {
        // Windows 10 builds without TLS 1.3 refuse the pair; TLS 1.2 alone still holds the floor.
        session.set_u32(
            WINHTTP_OPTION_SECURE_PROTOCOLS,
            WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2,
        )?;
    }
    // SAFETY: `session` is a live session handle.
    unsafe {
        WinHttpSetTimeouts(
            session.0,
            RESOLVE_TIMEOUT_MS,
            CONNECT_TIMEOUT_MS,
            SEND_TIMEOUT_MS,
            RECEIVE_TIMEOUT_MS,
        )
    }
    .map_err(network)?;
    // SAFETY: `session` is live and `host` is NUL-terminated.
    let connection =
        Handle::new(unsafe { WinHttpConnect(session.0, PCWSTR(host.as_ptr()), target.port, 0) })?;
    // SAFETY: `connection` is live; verb and path are NUL-terminated; null version, referrer and
    // accept types are WinHTTP's documented defaults (HTTP/1.1, none, none).
    let request = Handle::new(unsafe {
        WinHttpOpenRequest(
            connection.0,
            PCWSTR(verb.as_ptr()),
            PCWSTR(path.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            std::ptr::null(),
            WINHTTP_FLAG_SECURE | WINHTTP_FLAG_REFRESH,
        )
    })?;
    request.set_u32(
        WINHTTP_OPTION_REDIRECT_POLICY,
        WINHTTP_OPTION_REDIRECT_POLICY_NEVER,
    )?;
    request.set_u32(
        WINHTTP_OPTION_DISABLE_FEATURE,
        WINHTTP_DISABLE_COOKIES | WINHTTP_DISABLE_REDIRECTS | WINHTTP_DISABLE_AUTHENTICATION,
    )?;

    let optional = (!req.body.is_empty()).then(|| req.body.as_ptr().cast::<c_void>());
    let header_arg = (!headers.is_empty()).then_some(headers.as_slice());
    // SAFETY: `request` is live; the header slice and body buffer outlive this synchronous call,
    // and `body_len` is the body's exact length.
    unsafe { WinHttpSendRequest(request.0, header_arg, optional, body_len, body_len, 0) }
        .map_err(network)?;
    // SAFETY: `request` is live and was sent; the reserved argument must be null.
    unsafe { WinHttpReceiveResponse(request.0, std::ptr::null_mut()) }.map_err(network)?;

    let status = reject_redirect(query_status(&request)?)?;
    let retry_after = query_retry_after(&request);
    let body = read_body(&request, deadline)?;
    Ok(Response {
        status,
        retry_after,
        body,
    })
}

fn query_status(request: &Handle) -> Result<u16, HttpError> {
    let mut status = 0_u32;
    let mut size = size_of::<u32>() as u32;
    // SAFETY: `request` has a response; the buffer is a u32 and `size` is its byte length.
    unsafe {
        WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            PCWSTR::null(),
            Some((&raw mut status).cast::<c_void>()),
            &mut size,
            std::ptr::null_mut(),
        )
    }
    .map_err(network)?;
    u16::try_from(status).map_err(|_| HttpError::BadResponse)
}

/// `None` when absent or longer than any real value.
fn query_retry_after(request: &Handle) -> Option<String> {
    let mut buffer = [0_u16; RETRY_AFTER_CHARS];
    let mut size = (RETRY_AFTER_CHARS * 2) as u32;
    // SAFETY: `request` has a response; `size` is the buffer's byte length.
    unsafe {
        WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_RETRY_AFTER,
            PCWSTR::null(),
            Some(buffer.as_mut_ptr().cast::<c_void>()),
            &mut size,
            std::ptr::null_mut(),
        )
    }
    .ok()?;
    let chars = buffer.get(..size as usize / 2)?;
    Some(String::from_utf16_lossy(chars).trim().to_owned())
}

fn read_body(request: &Handle, deadline: Instant) -> Result<Vec<u8>, HttpError> {
    let mut body = Vec::new();
    let mut chunk = vec![0_u8; READ_CHUNK];
    loop {
        if Instant::now() >= deadline {
            return Err(HttpError::Network(TIMED_OUT));
        }
        let mut read = 0_u32;
        // SAFETY: `request` has a response; `chunk` is writable for its full length.
        unsafe {
            WinHttpReadData(
                request.0,
                chunk.as_mut_ptr().cast::<c_void>(),
                READ_CHUNK as u32,
                &mut read,
            )
        }
        .map_err(network)?;
        let read = read as usize;
        if read == 0 {
            return Ok(body);
        }
        if body.len() + read > MAX_BODY_BYTES {
            return Err(HttpError::TooLarge);
        }
        body.extend_from_slice(chunk.get(..read).ok_or(HttpError::BadResponse)?);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn http_and_other_schemes_are_refused_before_any_request() {
        for url in [
            "http://example.test/",
            "HTTP://example.test/",
            "ftp://example.test/",
            "//example.test/",
            "example.test",
        ] {
            assert_eq!(parse_url(url), Err(HttpError::InsecureUrl), "{url}");
        }
        let request = Request {
            method: Method::Get,
            url: "http://example.test/",
            headers: &[],
            body: &[],
        };
        assert!(matches!(send(&request), Err(HttpError::InsecureUrl)));
    }

    #[test]
    fn https_urls_split_into_host_port_and_path() {
        let t = parse_url("https://example.test/a/b?c=d").unwrap();
        assert_eq!(
            (t.host, t.port, t.path.as_str()),
            ("example.test", 443, "/a/b?c=d")
        );
        let t = parse_url("https://example.test:8443").unwrap();
        assert_eq!(
            (t.host, t.port, t.path.as_str()),
            ("example.test", 8443, "/")
        );
        let t = parse_url("https://example.test?x=1").unwrap();
        assert_eq!(t.path, "/?x=1");
    }

    #[test]
    fn malformed_https_urls_are_refused() {
        for url in [
            "https://",
            "https:///path",
            "https://user@example.test/",
            "https://example.test:0/",
            "https://example.test:99999/",
            "https://example.test:x/",
            "https://[::1]/",
            "https://example.test/a b",
            "https://example.test/#frag",
            "https://example.test\\@evil.test/",
            "https://example.test/\r\nX: y",
        ] {
            assert_eq!(parse_url(url), Err(HttpError::InvalidUrl), "{url}");
        }
    }

    #[test]
    fn redirects_are_refused_and_other_statuses_pass() {
        for status in [300, 301, 302, 303, 307, 308, 399] {
            assert_eq!(reject_redirect(status), Err(HttpError::Redirect(status)));
        }
        for status in [200, 204, 299, 400, 401, 429, 500] {
            assert_eq!(reject_redirect(status), Ok(status));
        }
    }

    #[test]
    fn headers_cannot_inject_lines() {
        assert_eq!(
            header_block(&[("Accept", "application/json"), ("X-A", "1")]).unwrap(),
            "Accept: application/json\r\nX-A: 1\r\n"
        );
        for bad in [
            [("X", "a\r\nInjected: 1")],
            [("X\n", "a")],
            [("", "a")],
            [("X:Y", "a")],
            [("X", "a\0b")],
        ] {
            assert_eq!(header_block(&bad), Err(HttpError::InvalidHeader));
        }
    }
}
