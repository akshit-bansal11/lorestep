//! Lorestep Codex desktop app: a thin Tauri shell over `codex-core`.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod error;
mod state;
mod sync;

use std::sync::atomic::AtomicBool;
use std::sync::{Arc, OnceLock};
use std::thread;

use codex_core::auth::status::Status;
use codex_core::auth::{self, session::Auth};
use codex_core::custom::PickStore;
use codex_core::library::Library;
use codex_core::{paths, providers, sessions, watch};
use tauri::window::{Effect, EffectsBuilder};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::commands::auth::AUTH_CHANGED_EVENT;
use crate::commands::info::InfoFetches;
use crate::state::AppState;

fn open_library() -> Result<Arc<Library>, String> {
    let path = paths::library_db_path().map_err(|e| e.to_string())?;
    Library::open(&path)
        .map(Arc::new)
        .map_err(|e| e.to_string())
}

/// Starts the manifest watcher and the play-session tracker; neither runs without a library.
fn start_background(app: &AppHandle) -> std::io::Result<()> {
    let state = app.state::<AppState>();
    let Ok(library) = state.library() else {
        return Ok(());
    };
    let providers = Arc::clone(&state.providers);
    let handle = app.clone();
    thread::Builder::new()
        .name("library-watcher".into())
        .spawn(move || watch::run(&providers, || commands::library::rescan_on_change(&handle)))?;
    let handle = app.clone();
    let sender = sessions::spawn(library, move || commands::library::push_games(&handle))?;
    // `set` fails only when already set, and this runs once.
    let _ = state.sessions.set(sender);
    Ok(())
}

fn main() {
    let state = AppState {
        library: open_library(),
        providers: Arc::new(providers::all()),
        scanning: Arc::new(AtomicBool::new(false)),
        sessions: OnceLock::new(),
    };
    let last_synced_at = state
        .library
        .as_ref()
        .ok()
        .and_then(|l| l.sync_state().ok())
        .and_then(|s| s.last_push_at);
    let (sync_handle, sync_rx) = sync::channel(last_synced_at);
    tauri::Builder::default()
        .manage(state)
        .manage(InfoFetches::default())
        .manage(PickStore::default())
        .invoke_handler(tauri::generate_handler![
            commands::library::get_library,
            commands::library::rescan,
            commands::launch::launch_game,
            commands::install::install_game,
            commands::install::uninstall_game,
            commands::settings::get_setting,
            commands::settings::set_setting,
            commands::folders::get_folders,
            commands::folders::create_folder,
            commands::folders::rename_folder,
            commands::folders::move_folder,
            commands::folders::delete_folder,
            commands::folders::set_folder_membership,
            commands::games::set_rating,
            commands::games::set_hidden,
            commands::run_check::run_check,
            commands::auth::auth_status,
            commands::auth::sign_in,
            commands::auth::cancel_sign_in,
            commands::auth::sign_out,
            commands::sync::sync_status,
            commands::info::get_game_info,
            commands::info::get_game_prices,
            commands::info::open_price_page,
            commands::custom::pick_game_file,
            commands::custom::add_custom_game,
            commands::custom::get_custom_game,
            commands::custom::update_custom_game,
            commands::custom::remove_custom_game,
            commands::custom::set_cover,
            commands::custom::reset_cover,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();
            let on_sign_in = sync_handle.clone();
            let auth = Arc::new(Auth::new(auth::client_id(), move |status| {
                // A missed event only delays the page until its next auth_status call.
                let _ = handle.emit(AUTH_CHANGED_EVENT, status);
                if matches!(status, Status::SignedIn { .. }) {
                    on_sign_in.request_now();
                }
            }));
            app.manage(Arc::clone(&auth));
            if let Ok(library) = app.state::<AppState>().library() {
                sync::start(
                    app.handle().clone(),
                    &sync_handle,
                    sync_rx,
                    library,
                    Arc::clone(&auth),
                )?;
            }
            app.manage(sync_handle);
            // The start-up refresh and the offline retries; idle while signed in or out.
            std::thread::spawn(move || auth.run());
            WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title(codex_core::APP_NAME)
                .inner_size(1100.0, 720.0)
                .min_inner_size(800.0, 520.0)
                .center()
                // Mica paints the window from the system theme; the page body is transparent
                // over it, so there is no white flash before the first paint.
                .transparent(true)
                .effects(EffectsBuilder::new().effect(Effect::Mica).build())
                // `None` follows the system light/dark setting.
                .theme(None)
                // Ctrl+wheel and Ctrl+/-/0 belong to the app (tile size), not WebView zoom.
                .zoom_hotkeys_enabled(false)
                .build()?;
            start_background(app.handle())?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Lorestep Codex failed to start");
}
