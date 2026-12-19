//! Signing in to Lorestep. The page only ever sees the status: no command returns a token.
use std::sync::Arc;

use codex_core::auth::session::Auth;
use codex_core::auth::status::Status;
use tauri::State;

use crate::error::CommandError;

/// Sent with the new status whenever it changes.
pub const AUTH_CHANGED_EVENT: &str = "auth://changed";

#[tauri::command]
pub fn auth_status(auth: State<'_, Arc<Auth>>) -> Status {
    auth.status()
}

/// Opens the browser and returns when the sign-in ends; the outcome arrives as `auth://changed`.
#[tauri::command]
pub async fn sign_in(auth: State<'_, Arc<Auth>>) -> Result<(), CommandError> {
    let auth = Arc::clone(&auth);
    tauri::async_runtime::spawn_blocking(move || auth.sign_in()).await?;
    Ok(())
}

#[tauri::command]
pub fn cancel_sign_in(auth: State<'_, Arc<Auth>>) {
    auth.cancel_sign_in();
}

#[tauri::command]
pub async fn sign_out(auth: State<'_, Arc<Auth>>) -> Result<(), CommandError> {
    let auth = Arc::clone(&auth);
    tauri::async_runtime::spawn_blocking(move || auth.sign_out()).await?;
    Ok(())
}
