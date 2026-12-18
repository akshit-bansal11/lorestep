//! Game info and prices from Lorestep. Commands answer from the library's cache at once; a
//! missing or stale entry is fetched on a background thread, and the page hears
//! `info://changed` or `prices://changed` with the game ids that got new values.
use std::collections::HashSet;
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;
use std::time::{Duration, Instant};

use codex_core::auth::session::Auth;
use codex_core::error::CoreError;
use codex_core::info::{self, Cached, GameInfo, GamePrice, INFO_TTL_MS, MAX_KEYS, PRICE_TTL_MS};
use codex_core::launch;
use codex_core::library::Library;
use codex_core::sync::SyncError;
use codex_core::sync::timing::now_ms;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::error::CommandError;
use crate::state::AppState;

/// Sent with the ids of games whose info was fetched.
pub const INFO_CHANGED_EVENT: &str = "info://changed";
/// Sent with the ids of games whose prices were fetched.
pub const PRICES_CHANGED_EVENT: &str = "prices://changed";
/// The pause after a failed fetch when Lorestep named none.
const FAILURE_PAUSE: Duration = Duration::from_secs(60);
/// The pause after a 404: Lorestep does not serve info or prices yet, which is not a failure to
/// retry every minute.
const NOT_AVAILABLE_PAUSE: Duration = Duration::from_secs(6 * 60 * 60);

/// What is being fetched, so one key is never asked twice at once and a failure pauses all
/// fetches for a while (no retry loop: the next command after the pause tries again).
#[derive(Default)]
pub struct InfoFetches {
    in_flight: Mutex<HashSet<String>>,
    paused_until: Mutex<Option<Instant>>,
}

/// One game's price for the page; `price` is `None` until known or when Lorestep has none.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PriceEntry {
    id: i64,
    price: Option<GamePrice>,
}

type Fetch<T> = fn(&Auth, &[String]) -> Result<Vec<(String, Option<T>)>, SyncError>;
type Store<T> = fn(&Library, &[(String, Option<T>)], i64) -> Result<(), CoreError>;

/// Fetches the stale entries among `cached` in the background, at most [`MAX_KEYS`] per request.
fn refresh<T: Send + 'static>(
    app: &AppHandle,
    library: Arc<Library>,
    cached: &[Cached<T>],
    ttl_ms: i64,
    fetch: Fetch<T>,
    store: Store<T>,
    event: &'static str,
) {
    let now = now_ms();
    let fetches = app.state::<InfoFetches>();
    let paused = *fetches
        .paused_until
        .lock()
        .unwrap_or_else(PoisonError::into_inner);
    if paused.is_some_and(|until| until > Instant::now()) {
        return;
    }
    let mut claimed: Vec<(String, i64)> = Vec::new();
    {
        let mut in_flight = fetches
            .in_flight
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        for c in cached.iter().filter(|c| c.needs_fetch(now, ttl_ms)) {
            if in_flight.insert(c.key.clone()) {
                claimed.push((c.key.clone(), c.game_id));
            }
        }
    }
    if claimed.is_empty() {
        return;
    }
    let app = app.clone();
    let auth = Arc::clone(&app.state::<Arc<Auth>>());
    // A failed spawn leaves the keys claimed until restart; the cache simply stays as it is.
    let _ = thread::Builder::new()
        .name("lorestep-info".into())
        .spawn(move || {
            for chunk in claimed.chunks(MAX_KEYS) {
                let keys: Vec<String> = chunk.iter().map(|(k, _)| k.clone()).collect();
                match fetch(&auth, &keys) {
                    Ok(items) => {
                        if store(&library, &items, now_ms()).is_ok() {
                            let ids: Vec<i64> = chunk.iter().map(|(_, id)| *id).collect();
                            let _ = app.emit(event, ids);
                        }
                    }
                    Err(e) => {
                        let pause = if e.is_not_found() {
                            NOT_AVAILABLE_PAUSE
                        } else {
                            e.retry_after().unwrap_or(FAILURE_PAUSE)
                        };
                        let fetches = app.state::<InfoFetches>();
                        *fetches
                            .paused_until
                            .lock()
                            .unwrap_or_else(PoisonError::into_inner) = Some(Instant::now() + pause);
                        break;
                    }
                }
            }
            let fetches = app.state::<InfoFetches>();
            let mut in_flight = fetches
                .in_flight
                .lock()
                .unwrap_or_else(PoisonError::into_inner);
            for (key, _) in &claimed {
                in_flight.remove(key);
            }
        });
}

/// A game's cached info (`None` until known); fetches it when missing or older than 7 days.
#[tauri::command]
pub async fn get_game_info(
    app: AppHandle,
    state: State<'_, AppState>,
    id: i64,
) -> Result<Option<GameInfo>, CommandError> {
    let library = state.library()?;
    let lib = Arc::clone(&library);
    let cached = tauri::async_runtime::spawn_blocking(move || lib.cached_info(id)).await??;
    let cached = cached.ok_or_else(|| {
        CommandError::new("game_not_found", "That game is no longer in the library.")
    })?;
    refresh(
        &app,
        library,
        std::slice::from_ref(&cached),
        INFO_TTL_MS,
        info::fetch_info,
        Library::store_info,
        INFO_CHANGED_EVENT,
    );
    Ok(cached.value)
}

/// The cached prices of `ids`; fetches those missing or older than 12 hours.
#[tauri::command]
pub async fn get_game_prices(
    app: AppHandle,
    state: State<'_, AppState>,
    ids: Vec<i64>,
) -> Result<Vec<PriceEntry>, CommandError> {
    let library = state.library()?;
    let lib = Arc::clone(&library);
    let cached = tauri::async_runtime::spawn_blocking(move || lib.cached_prices(&ids)).await??;
    refresh(
        &app,
        library,
        &cached,
        PRICE_TTL_MS,
        info::fetch_prices,
        Library::store_prices,
        PRICES_CHANGED_EVENT,
    );
    Ok(cached
        .into_iter()
        .map(|c| PriceEntry {
            id: c.game_id,
            price: c.value,
        })
        .collect())
}

/// Opens the store page of a game's cached price in the browser; only an `https://` URL.
#[tauri::command]
pub async fn open_price_page(state: State<'_, AppState>, id: i64) -> Result<(), CommandError> {
    let library = state.library()?;
    tauri::async_runtime::spawn_blocking(move || {
        let url = library
            .cached_prices(&[id])?
            .into_iter()
            .next()
            .and_then(|c| c.value)
            .and_then(|p| p.url)
            .filter(|u| u.starts_with("https://"))
            .ok_or_else(|| {
                CommandError::new("no_price_page", "This game has no store page to open.")
            })?;
        launch::open_uri(&url)
            .map_err(|_| CommandError::new("open_failed", "Codex couldn't open your browser."))
    })
    .await?
}
