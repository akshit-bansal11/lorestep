//! PKCE S256 (RFC 7636) and the random strings sign-in needs, from the Windows CNG system RNG.

use windows::Win32::Security::Cryptography::{
    BCRYPT_SHA256_ALG_HANDLE, BCRYPT_USE_SYSTEM_PREFERRED_RNG, BCryptGenRandom, BCryptHash,
};

use crate::auth::AuthError;
use crate::base64::{self, Alphabet};

/// Random bytes in a code verifier: 64 base64url characters, inside RFC 7636's 43 to 128.
pub const VERIFIER_BYTES: usize = 48;
/// Random bytes in a `state` value.
pub const STATE_BYTES: usize = 32;

/// `n` bytes from the system RNG as base64url without padding.
pub fn random_string(n: usize) -> Result<String, AuthError> {
    let mut bytes = vec![0_u8; n];
    // SAFETY: `bytes` is writable for its full length; no algorithm handle is passed, as
    // BCRYPT_USE_SYSTEM_PREFERRED_RNG requires.
    let status = unsafe { BCryptGenRandom(None, &mut bytes, BCRYPT_USE_SYSTEM_PREFERRED_RNG) };
    if status.0 < 0 {
        return Err(AuthError::Crypto);
    }
    Ok(base64::encode(&bytes, Alphabet::UrlSafe, false))
}

/// The S256 `code_challenge` for `verifier`: base64url, no padding, of its SHA-256.
pub fn challenge(verifier: &str) -> Result<String, AuthError> {
    let mut digest = [0_u8; 32];
    // SAFETY: the SHA-256 pseudo-handle needs no open or close; `digest` is exactly the 32 bytes
    // SHA-256 writes, and the input slice outlives the call.
    let status = unsafe {
        BCryptHash(
            BCRYPT_SHA256_ALG_HANDLE,
            None,
            verifier.as_bytes(),
            &mut digest,
        )
    };
    if status.0 < 0 {
        return Err(AuthError::Crypto);
    }
    Ok(base64::encode(&digest, Alphabet::UrlSafe, false))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc_7636_appendix_b_vector() {
        assert_eq!(
            challenge("dBjftJeZ4CVP-mJ92K27uhbUJU1p1r_wW1gFWFOEjXk").unwrap(),
            "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
        );
    }

    #[test]
    fn random_strings_are_url_safe_the_right_length_and_differ() {
        let a = random_string(VERIFIER_BYTES).unwrap();
        let b = random_string(VERIFIER_BYTES).unwrap();
        assert_eq!(a.len(), 64);
        assert_ne!(a, b);
        assert!(
            a.bytes()
                .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
        );
        assert_eq!(random_string(STATE_BYTES).unwrap().len(), 43);
    }
}
