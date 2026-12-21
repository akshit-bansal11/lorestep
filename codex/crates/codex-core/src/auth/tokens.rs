//! Neon Auth's token and userinfo endpoints, and what Codex reads from their answers.

use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde_json::Value;

use crate::auth::{AuthError, RESOURCE, endpoint, form};
use crate::base64::{self, Alphabet};
use crate::net::http::{self, Method, Request};

/// The access token's lifetime when the answer gives none (Neon's is about an hour).
const DEFAULT_TTL: Duration = Duration::from_secs(3600);
/// A longer `expires_in` is clamped to this, so a bad answer cannot postpone every refresh.
const MAX_TTL: Duration = Duration::from_secs(24 * 3600);
const MAX_TOKEN_BYTES: usize = 4096;
const MAX_EMAIL_PART_CHARS: usize = 200;
const FORM: &str = "application/x-www-form-urlencoded";
const JSON: &str = "application/json";

/// A token pair. No `Debug`, so it cannot be logged by accident.
pub struct Tokens {
    pub access_token: String,
    pub refresh_token: String,
    /// When to stop using `access_token`: never later than its JWT `exp` or `expires_in`.
    pub expires_at: SystemTime,
}

/// What is traded at the token endpoint.
pub enum Grant<'a> {
    /// The code the loopback callback received, with this sign-in's verifier and redirect URI.
    Code {
        code: &'a str,
        verifier: &'a str,
        redirect_uri: &'a str,
    },
    /// The stored refresh token (rotated: it is spent once the server answers).
    Refresh { refresh_token: &'a str },
}

/// 1 to 4096 printable ASCII characters, no spaces: what a token or code may look like.
pub(crate) fn is_token(s: &str) -> bool {
    (1..=MAX_TOKEN_BYTES).contains(&s.len()) && s.bytes().all(|b| (0x21..=0x7e).contains(&b))
}

/// The form body for `grant`. `resource` goes on both grants, as Neon requires.
fn token_form(grant: &Grant<'_>, client_id: &str) -> String {
    match grant {
        Grant::Code {
            code,
            verifier,
            redirect_uri,
        } => form::encode(&[
            ("grant_type", "authorization_code"),
            ("code", code),
            ("code_verifier", verifier),
            ("redirect_uri", redirect_uri),
            ("client_id", client_id),
            ("resource", RESOURCE),
        ]),
        Grant::Refresh { refresh_token } => form::encode(&[
            ("grant_type", "refresh_token"),
            ("refresh_token", refresh_token),
            ("client_id", client_id),
            ("resource", RESOURCE),
        ]),
    }
}

/// Trades `grant` for a token pair. A 400 or 401 is [`AuthError::Revoked`] (for a refresh: the
/// grant ended, as the extension reads it); another non-2xx is [`AuthError::Server`]; a network
/// failure is [`AuthError::Unreachable`].
pub fn request_tokens(grant: &Grant<'_>, client_id: &str) -> Result<Tokens, AuthError> {
    let body = token_form(grant, client_id);
    let res = http::send(&Request {
        method: Method::Post,
        url: &endpoint("token"),
        headers: &[("Content-Type", FORM), ("Accept", JSON)],
        body: body.as_bytes(),
    })?;
    let previous = match grant {
        Grant::Refresh { refresh_token } => Some(*refresh_token),
        Grant::Code { .. } => None,
    };
    match res.status {
        200..=299 => {
            read_tokens(&res.body, SystemTime::now(), previous).ok_or(AuthError::BadAnswer)
        }
        400 | 401 => Err(AuthError::Revoked),
        status => Err(AuthError::Server(status)),
    }
}

/// A token-endpoint answer as [`Tokens`], or `None` if a field is off. A refresh answer may omit
/// `refresh_token` (RFC 6749 6); then `previous` stays.
fn read_tokens(body: &[u8], now: SystemTime, previous: Option<&str>) -> Option<Tokens> {
    let json: Value = serde_json::from_slice(body).ok()?;
    let access = json.get("access_token")?.as_str()?;
    let refresh = match json.get("refresh_token") {
        Some(v) => v.as_str()?,
        None => previous?,
    };
    let bearer = json
        .get("token_type")?
        .as_str()?
        .eq_ignore_ascii_case("bearer");
    if !bearer || !is_token(access) || !is_token(refresh) {
        return None;
    }
    let ttl = json
        .get("expires_in")
        .and_then(Value::as_u64)
        .filter(|&s| s > 0)
        .map_or(DEFAULT_TTL, |s| Duration::from_secs(s).min(MAX_TTL));
    let by_ttl = now + ttl;
    // The JWT's own `exp` wins when it is earlier, unless it is already past (a fast local clock),
    // which would otherwise refresh on every call.
    let expires_at = jwt_expiry(access)
        .filter(|&exp| exp > now)
        .map_or(by_ttl, |exp| exp.min(by_ttl));
    Some(Tokens {
        access_token: access.to_owned(),
        refresh_token: refresh.to_owned(),
        expires_at,
    })
}

/// The `exp` claim of a JWT, read without verifying the signature: it is only ever used to
/// schedule a refresh, never to trust anything. `None` for anything that is not a 3-part JWT
/// with a numeric `exp`.
pub fn jwt_expiry(token: &str) -> Option<SystemTime> {
    let mut parts = token.split('.');
    let (Some(_), Some(payload), Some(_), None) =
        (parts.next(), parts.next(), parts.next(), parts.next())
    else {
        return None;
    };
    let json = base64::decode(payload.as_bytes(), Alphabet::UrlSafe)?;
    let exp = serde_json::from_slice::<Value>(&json)
        .ok()?
        .get("exp")?
        .as_u64()?;
    UNIX_EPOCH.checked_add(Duration::from_secs(exp))
}

/// The account's email from userinfo, for "Signed in as" (display only: nothing is decided on
/// it). Neon's id_token carries no email. Any failure is `""`; the sign-in stands.
pub fn userinfo_email(access_token: &str) -> String {
    let auth = format!("Bearer {access_token}");
    let res = http::send(&Request {
        method: Method::Get,
        url: &endpoint("userinfo"),
        headers: &[("Authorization", auth.as_str()), ("Accept", JSON)],
        body: &[],
    });
    res.ok()
        .filter(|r| r.status == 200)
        .and_then(|r| serde_json::from_slice::<Value>(&r.body).ok())
        .and_then(|json| json.get("email")?.as_str().map(clean_email))
        .unwrap_or_default()
}

/// `email` if it looks like `local@domain` with no spaces or control characters, else `""`.
fn clean_email(email: &str) -> String {
    let part_ok = |s: &str| {
        (1..=MAX_EMAIL_PART_CHARS).contains(&s.chars().count())
            && s.chars()
                .all(|c| !c.is_whitespace() && !c.is_control() && c != '@')
    };
    match email.split_once('@') {
        Some((local, domain)) if part_ok(local) && part_ok(domain) => email.to_owned(),
        _ => String::new(),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn jwt(payload: &Value) -> String {
        let encode = |bytes: &[u8]| base64::encode(bytes, Alphabet::UrlSafe, false);
        format!(
            "{}.{}.{}",
            encode(br#"{"alg":"EdDSA"}"#),
            encode(payload.to_string().as_bytes()),
            encode(b"signature")
        )
    }

    fn at(secs: u64) -> SystemTime {
        UNIX_EPOCH + Duration::from_secs(secs)
    }

    #[test]
    fn jwt_exp_is_read_from_the_payload() {
        assert_eq!(
            jwt_expiry(&jwt(&json!({"exp": 1_800_000_000}))),
            Some(at(1_800_000_000))
        );
    }

    #[test]
    fn jwt_without_a_numeric_exp_or_three_parts_has_no_expiry() {
        assert_eq!(jwt_expiry(&jwt(&json!({"sub": "x"}))), None);
        assert_eq!(jwt_expiry(&jwt(&json!({"exp": "soon"}))), None);
        assert_eq!(jwt_expiry(&jwt(&json!({"exp": -5}))), None);
        assert_eq!(jwt_expiry("opaque-token"), None);
        assert_eq!(jwt_expiry("a.b"), None);
        assert_eq!(jwt_expiry("a.b.c.d"), None);
        assert_eq!(jwt_expiry("a.!!!.c"), None);
    }

    #[test]
    fn both_grants_send_resource_and_client_id() {
        let code = token_form(
            &Grant::Code {
                code: "c0de",
                verifier: "v",
                redirect_uri: "http://127.0.0.1:5000/callback",
            },
            "client",
        );
        let refresh = token_form(&Grant::Refresh { refresh_token: "r" }, "client");
        let resource = "resource=https%3A%2F%2Florestep.akshitbansal.dev%2Fapi%2Fv1%2Fsync";
        for body in [&code, &refresh] {
            assert!(body.contains(resource), "{body}");
            assert!(body.contains("client_id=client"), "{body}");
        }
        assert!(code.starts_with("grant_type=authorization_code&code=c0de&code_verifier=v"));
        assert!(code.contains("redirect_uri=http%3A%2F%2F127.0.0.1%3A5000%2Fcallback"));
        assert!(refresh.starts_with("grant_type=refresh_token&refresh_token=r&"));
    }

    #[test]
    fn token_answer_uses_the_earlier_of_exp_and_expires_in() {
        let now = at(1_000);
        let access = jwt(&json!({"exp": 1_600}));
        let body = json!({"access_token": access, "token_type": "Bearer", "expires_in": 3600,
            "refresh_token": "r1"});
        let t = read_tokens(body.to_string().as_bytes(), now, None).unwrap();
        assert_eq!(
            (t.access_token.as_str(), t.refresh_token.as_str()),
            (access.as_str(), "r1")
        );
        assert_eq!(t.expires_at, at(1_600));

        let body = json!({"access_token": "opaque", "token_type": "bearer", "expires_in": 60,
            "refresh_token": "r1"});
        let t = read_tokens(body.to_string().as_bytes(), now, None).unwrap();
        assert_eq!(t.expires_at, at(1_060));
    }

    #[test]
    fn a_past_exp_falls_back_to_expires_in_and_a_missing_one_to_an_hour() {
        let now = at(1_000);
        let body = json!({"access_token": jwt(&json!({"exp": 10})), "token_type": "Bearer",
            "refresh_token": "r1"});
        let t = read_tokens(body.to_string().as_bytes(), now, None).unwrap();
        assert_eq!(t.expires_at, at(4_600));
    }

    #[test]
    fn a_refresh_answer_without_refresh_token_keeps_the_old_one() {
        let body = json!({"access_token": "a2", "token_type": "Bearer", "expires_in": 3600});
        let bytes = body.to_string();
        let t = read_tokens(bytes.as_bytes(), at(0), Some("r-old")).unwrap();
        assert_eq!(t.refresh_token, "r-old");
        assert!(read_tokens(bytes.as_bytes(), at(0), None).is_none());
    }

    #[test]
    fn malformed_token_answers_are_refused() {
        for body in [
            json!({"access_token": "a", "token_type": "mac", "refresh_token": "r"}),
            json!({"access_token": "a b", "token_type": "Bearer", "refresh_token": "r"}),
            json!({"access_token": "a", "token_type": "Bearer", "refresh_token": ""}),
            json!({"access_token": "a", "token_type": "Bearer", "refresh_token": 5}),
            json!({"token_type": "Bearer", "refresh_token": "r"}),
            json!({"access_token": "a", "refresh_token": "r"}),
        ] {
            assert!(
                read_tokens(body.to_string().as_bytes(), at(0), Some("p")).is_none(),
                "{body}"
            );
        }
        assert!(read_tokens(b"not json", at(0), None).is_none());
        assert!(!is_token(&"x".repeat(MAX_TOKEN_BYTES + 1)));
    }

    #[test]
    fn emails_are_kept_only_when_they_look_like_one() {
        assert_eq!(clean_email("ada@example.test"), "ada@example.test");
        for bad in [
            "",
            "ada",
            "@example.test",
            "ada@",
            "a b@example.test",
            "a@b@c",
            "a\u{7}@b",
        ] {
            assert_eq!(clean_email(bad), "", "{bad:?}");
        }
    }
}
