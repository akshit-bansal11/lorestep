//! The refresh token's only home: Windows Credential Manager, as a generic credential of this
//! Windows user on this PC (`CRED_PERSIST_LOCAL_MACHINE`: kept across sign-ins to Windows, never
//! roamed to other PCs). The account's email rides along as the credential's user name, so an
//! offline start can say who is signed in. Never a file, never the library database.

use windows::Win32::Foundation::ERROR_NOT_FOUND;
use windows::Win32::Security::Credentials::{
    CRED_MAX_CREDENTIAL_BLOB_SIZE, CRED_PERSIST_LOCAL_MACHINE, CRED_TYPE_GENERIC, CREDENTIALW,
    CredDeleteW, CredFree, CredReadW, CredWriteW,
};
use windows::core::{PCWSTR, PWSTR};

use crate::auth::AuthError;
use crate::auth::tokens::is_token;
use crate::launch::wide;

/// The credential's name, as Credential Manager lists it.
pub const TARGET: &str = "Lorestep Codex/refresh";

/// A stored sign-in. No `Debug`, so the token cannot be logged by accident.
pub struct Stored {
    pub refresh_token: String,
    /// May be empty when userinfo gave none.
    pub email: String,
}

/// The stored sign-in, or `None`. A stored value that is not a token is deleted and is `None`.
pub fn read() -> Result<Option<Stored>, AuthError> {
    read_at(TARGET)
}

/// Stores `refresh_token` and `email`, replacing any earlier sign-in.
pub fn write(refresh_token: &str, email: &str) -> Result<(), AuthError> {
    write_at(TARGET, refresh_token, email)
}

/// Deletes the stored sign-in; nothing stored is not an error.
pub fn delete() -> Result<(), AuthError> {
    delete_at(TARGET)
}

/// The Win32 code inside a failed call's HRESULT.
fn code(e: &windows::core::Error) -> u32 {
    (e.code().0 as u32) & 0xFFFF
}

/// A buffer CredReadW allocated, freed on drop.
struct CredBuffer(*mut CREDENTIALW);

impl Drop for CredBuffer {
    fn drop(&mut self) {
        // SAFETY: the pointer came from a successful CredReadW and is freed exactly once, here.
        unsafe { CredFree(self.0.cast_const().cast()) };
    }
}

fn read_at(target: &str) -> Result<Option<Stored>, AuthError> {
    let name = wide(target);
    let mut raw: *mut CREDENTIALW = std::ptr::null_mut();
    // SAFETY: `name` is NUL-terminated; on success `raw` points to a buffer this function owns
    // until CredBuffer frees it.
    match unsafe { CredReadW(PCWSTR(name.as_ptr()), CRED_TYPE_GENERIC, None, &mut raw) } {
        Ok(()) => {}
        Err(e) if code(&e) == ERROR_NOT_FOUND.0 => return Ok(None),
        Err(e) => return Err(AuthError::Credential(code(&e))),
    }
    if raw.is_null() {
        return Ok(None);
    }
    let buffer = CredBuffer(raw);
    // SAFETY: CredReadW succeeded, so the pointer is a valid CREDENTIALW until `buffer` drops.
    let cred = unsafe { &*buffer.0 };
    let blob: &[u8] = if cred.CredentialBlob.is_null() {
        &[]
    } else {
        // SAFETY: the blob is CredentialBlobSize bytes inside the same CredReadW buffer.
        unsafe { std::slice::from_raw_parts(cred.CredentialBlob, cred.CredentialBlobSize as usize) }
    };
    let refresh_token = std::str::from_utf8(blob)
        .ok()
        .filter(|t| is_token(t))
        .map(str::to_owned);
    let email = if cred.UserName.is_null() {
        String::new()
    } else {
        // SAFETY: a non-null UserName is a NUL-terminated string inside the same buffer.
        unsafe { cred.UserName.to_string() }.unwrap_or_default()
    };
    drop(buffer);
    match refresh_token {
        Some(refresh_token) => Ok(Some(Stored {
            refresh_token,
            email,
        })),
        None => delete_at(target).map(|()| None),
    }
}

fn write_at(target: &str, refresh_token: &str, email: &str) -> Result<(), AuthError> {
    let mut blob = refresh_token.as_bytes().to_vec();
    let size = u32::try_from(blob.len())
        .ok()
        .filter(|&n| n <= CRED_MAX_CREDENTIAL_BLOB_SIZE)
        .ok_or(AuthError::BadAnswer)?;
    let mut name = wide(target);
    let mut user = wide(email);
    let cred = CREDENTIALW {
        Type: CRED_TYPE_GENERIC,
        TargetName: PWSTR(name.as_mut_ptr()),
        CredentialBlobSize: size,
        CredentialBlob: blob.as_mut_ptr(),
        Persist: CRED_PERSIST_LOCAL_MACHINE,
        UserName: PWSTR(user.as_mut_ptr()),
        ..Default::default()
    };
    // SAFETY: every pointer in `cred` points into a buffer that outlives this synchronous call;
    // CredWriteW copies what it keeps.
    unsafe { CredWriteW(&cred, 0) }.map_err(|e| AuthError::Credential(code(&e)))
}

fn delete_at(target: &str) -> Result<(), AuthError> {
    let name = wide(target);
    // SAFETY: `name` is NUL-terminated and outlives the call.
    match unsafe { CredDeleteW(PCWSTR(name.as_ptr()), CRED_TYPE_GENERIC, None) } {
        Ok(()) => Ok(()),
        Err(e) if code(&e) == ERROR_NOT_FOUND.0 => Ok(()),
        Err(e) => Err(AuthError::Credential(code(&e))),
    }
}

#[cfg(test)]
mod tests {
    use std::time::{SystemTime, UNIX_EPOCH};

    use super::*;

    /// A target no real sign-in uses, unique per run, so tests never touch the user's own.
    fn test_target(name: &str) -> String {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        format!("Lorestep Codex/test/{name}/{}-{nanos}", std::process::id())
    }

    #[test]
    fn a_sign_in_round_trips_and_deletes() {
        let target = test_target("round-trip");
        assert!(read_at(&target).unwrap().is_none());
        write_at(&target, "refresh-1", "ada@example.test").unwrap();
        let stored = read_at(&target).unwrap().unwrap();
        assert_eq!(
            (stored.refresh_token.as_str(), stored.email.as_str()),
            ("refresh-1", "ada@example.test")
        );
        write_at(&target, "refresh-2", "").unwrap();
        let stored = read_at(&target).unwrap().unwrap();
        assert_eq!(
            (stored.refresh_token.as_str(), stored.email.as_str()),
            ("refresh-2", "")
        );
        delete_at(&target).unwrap();
        assert!(read_at(&target).unwrap().is_none());
        delete_at(&target).unwrap();
    }

    #[test]
    fn a_stored_value_that_is_not_a_token_is_dropped() {
        let target = test_target("not-a-token");
        write_at(&target, "has space", "").unwrap();
        assert!(read_at(&target).unwrap().is_none());
        assert!(read_at(&target).unwrap().is_none());
    }

    #[test]
    fn a_token_too_large_for_the_store_is_refused() {
        let target = test_target("too-large");
        let big = "x".repeat(CRED_MAX_CREDENTIAL_BLOB_SIZE as usize + 1);
        assert!(matches!(
            write_at(&target, &big, ""),
            Err(AuthError::BadAnswer)
        ));
        assert!(read_at(&target).unwrap().is_none());
    }
}
