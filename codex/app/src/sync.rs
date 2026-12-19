//! The sync scheduler: one thread that runs `codex_core::sync::sync_once` after sign-in, after
//! each scan, 5 s after the last local edit, and every 15 minutes. One run at a time (the thread is
//! the only caller), and it sleeps on a channel between runs, so it never spins.
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use codex_core::auth::session::Auth;
use codex_core::library::Library;
use codex_core::sync::timing::{backoff, with_jitter};
use codex_core::sync::{SyncError, sync_once};
use serde::Serialize;
use tauri::{AppHandle, Emitter};

/// Sent with the new [`SyncStatus`] whenever it changes.
pub const SYNC_STATUS_EVENT: &str = "sync://status";
/// The background run's period.
const PERIOD: Duration = Duration::from_secs(15 * 60);
/// The quiet time after a local edit before its run.
const DEBOUNCE: Duration = Duration::from_secs(5);
/// The least time between two runs, however many triggers arrive.
const MIN_GAP: Duration = Duration::from_secs(30);

/// Where sync stands, for the nav rail.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SyncState {
    Idle,
    Syncing,
    Offline,
    Error,
    NeedsSignIn,
    /// Lorestep refused the marks as invalid; pushing waits (6 h or a restart), pulling goes on.
    WaitingForServer,
}

/// The `sync://status` payload. `message` is safe to show; it never holds a token.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatus {
    pub state: SyncState,
    /// Epoch ms of the last successful run.
    pub last_synced_at: Option<i64>,
    pub message: Option<String>,
}

/// Why the scheduler should run.
pub enum Trigger {
    /// Sign-in or a scan: run as soon as allowed.
    Now,
    /// A local edit: run once edits stop for [`DEBOUNCE`].
    Edit,
}

/// The app's handle on the scheduler; managed Tauri state.
#[derive(Clone)]
pub struct SyncHandle {
    tx: Sender<Trigger>,
    status: Arc<Mutex<SyncStatus>>,
}

impl SyncHandle {
    /// Asks for a run as soon as allowed. A scheduler that never started ignores it.
    pub fn request_now(&self) {
        let _ = self.tx.send(Trigger::Now);
    }

    /// Records a local edit; the run follows once edits stop.
    pub fn edited(&self) {
        let _ = self.tx.send(Trigger::Edit);
    }

    /// The current status; no work.
    pub fn status(&self) -> SyncStatus {
        self.status
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }
}

/// The handle and the receiving end the scheduler thread takes in [`start`].
pub fn channel(last_synced_at: Option<i64>) -> (SyncHandle, Receiver<Trigger>) {
    let (tx, rx) = mpsc::channel();
    let status = SyncStatus {
        state: SyncState::Idle,
        last_synced_at,
        message: None,
    };
    let handle = SyncHandle {
        tx,
        status: Arc::new(Mutex::new(status)),
    };
    (handle, rx)
}

/// Starts the scheduler thread.
pub fn start(
    app: AppHandle,
    handle: &SyncHandle,
    rx: Receiver<Trigger>,
    library: Arc<Library>,
    auth: Arc<Auth>,
) -> std::io::Result<()> {
    let status = Arc::clone(&handle.status);
    thread::Builder::new()
        .name("lorestep-sync".into())
        .spawn(move || run(&rx, &app, &status, &library, &auth))?;
    Ok(())
}

fn publish(app: &AppHandle, status: &Mutex<SyncStatus>, next: SyncStatus) {
    let mut current = status.lock().unwrap_or_else(PoisonError::into_inner);
    if *current != next {
        *current = next;
        // A missed event only delays the rail until the page asks with `sync_status`.
        let _ = app.emit(SYNC_STATUS_EVENT, &*current);
    }
}

/// A seed for jitter that differs between PCs and runs; not for anything secret.
fn seed() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| u64::from(d.subsec_nanos()))
}

fn run(
    rx: &Receiver<Trigger>,
    app: &AppHandle,
    status: &Mutex<SyncStatus>,
    library: &Library,
    auth: &Auth,
) {
    let mut scheduled = Instant::now() + PERIOD;
    let mut debounce: Option<Instant> = None;
    let mut not_before = Instant::now();
    let mut failures: u32 = 0;
    loop {
        let wake = debounce
            .map_or(scheduled, |d| d.min(scheduled))
            .max(not_before);
        let now = Instant::now();
        match rx.recv_timeout(wake.saturating_duration_since(now)) {
            Ok(Trigger::Now) => scheduled = scheduled.min(now),
            Ok(Trigger::Edit) => debounce = Some(now + DEBOUNCE),
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        let now = Instant::now();
        let due = debounce.map_or(scheduled, |d| d.min(scheduled));
        if now < due || now < not_before {
            continue;
        }
        let last = status
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .last_synced_at;
        publish(
            app,
            status,
            SyncStatus {
                state: SyncState::Syncing,
                last_synced_at: last,
                message: None,
            },
        );
        let result = sync_once(library, auth);
        let now = Instant::now();
        debounce = None;
        scheduled = now + PERIOD;
        not_before = now + MIN_GAP;
        let next = match result {
            Ok(outcome) => {
                failures = 0;
                SyncStatus {
                    state: SyncState::Idle,
                    last_synced_at: Some(outcome.at),
                    message: None,
                }
            }
            Err(e) => {
                let state = match e {
                    SyncError::NeedsSignIn => SyncState::NeedsSignIn,
                    SyncError::Offline => SyncState::Offline,
                    SyncError::WaitingForServer => SyncState::WaitingForServer,
                    _ => SyncState::Error,
                };
                if !matches!(state, SyncState::NeedsSignIn | SyncState::WaitingForServer) {
                    // Offline changes stay queued in the library; retry with a growing pause.
                    failures = failures.saturating_add(1);
                    let wait = e.retry_after().unwrap_or_else(|| backoff(failures));
                    not_before = now + with_jitter(wait, seed()).max(MIN_GAP);
                    scheduled = not_before;
                } else {
                    // Signing in sends `Now`; until then only the periodic run checks. A paused push
                    // is no failure to back off from: the pull already ran, the period goes on.
                    failures = 0;
                }
                SyncStatus {
                    state,
                    last_synced_at: last,
                    message: Some(e.to_string()),
                }
            }
        };
        publish(app, status, next);
    }
}
