//! Play sessions for games Codex launched. While any launched game is tracked, running processes
//! are checked every 15 s for one whose image is inside its install folder; with none tracked the
//! thread blocks on its channel and costs nothing.
use std::sync::Arc;
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use crate::error::CoreError;
use crate::library::Library;
use crate::process;

const POLL: Duration = Duration::from_secs(15);
/// Polls a launched game gets to appear (store launcher, update, splash) before it is dropped: 3 minutes.
const GRACE_POLLS: u32 = 12;

/// A game Codex just started or handed to its store.
pub struct Launched {
    pub game_id: i64,
    pub install_dir: String,
}

struct Tracked {
    game_id: i64,
    /// Lowercased install folder ending in `\`, compared against lowercased image paths.
    folder: String,
    session: Option<i64>,
    misses: u32,
}

#[derive(Default)]
struct Tracker {
    tracked: Vec<Tracked>,
}

/// `C:\Games\X/` and `c:\games\x` both become `c:\games\x\`; `None` for an empty folder.
fn folder_prefix(install_dir: &str) -> Option<String> {
    let folder = install_dir.replace('/', "\\").to_lowercase();
    let folder = folder.trim_end_matches('\\');
    (!folder.is_empty()).then(|| format!("{folder}\\"))
}

impl Tracker {
    fn add(&mut self, launched: Launched) {
        let Some(folder) = folder_prefix(&launched.install_dir) else {
            return;
        };
        if self.tracked.iter().all(|t| t.game_id != launched.game_id) {
            self.tracked.push(Tracked {
                game_id: launched.game_id,
                folder,
                session: None,
                misses: 0,
            });
        }
    }

    /// One check against `images` (lowercased paths) at `now`. A running game opens or extends its
    /// session; a game gone closes it at the last time it was seen. Returns true when a session
    /// opened or closed. A database error keeps tracking every game and is returned after the pass.
    fn poll(&mut self, images: &[String], now: i64, library: &Library) -> Result<bool, CoreError> {
        let mut changed = false;
        let mut error = None;
        self.tracked.retain_mut(|t| {
            let running = images.iter().any(|image| image.starts_with(&t.folder));
            match (running, t.session) {
                (true, Some(id)) => {
                    if let Err(e) = library.extend_session(id, now) {
                        error = Some(e);
                    }
                    true
                }
                (true, None) => {
                    match library.start_session(t.game_id, now) {
                        Ok(id) => {
                            t.session = Some(id);
                            changed = true;
                        }
                        Err(e) => error = Some(e),
                    }
                    true
                }
                (false, Some(_)) => {
                    changed = true;
                    false
                }
                (false, None) => {
                    t.misses += 1;
                    t.misses < GRACE_POLLS
                }
            }
        });
        error.map_or(Ok(changed), Err)
    }
}

fn unix_now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| i64::try_from(d.as_secs()).unwrap_or(i64::MAX))
}

fn run(rx: &Receiver<Launched>, library: &Library, on_change: &dyn Fn()) {
    let mut tracker = Tracker::default();
    loop {
        let message = if tracker.tracked.is_empty() {
            rx.recv().map_err(|_| RecvTimeoutError::Disconnected)
        } else {
            rx.recv_timeout(POLL)
        };
        match message {
            Ok(launched) => tracker.add(launched),
            Err(RecvTimeoutError::Timeout) => {
                // After a database error the page re-reads the library anyway; each session keeps
                // its last good end time and the next poll tries again.
                let images = process::running_images();
                if tracker.poll(&images, unix_now(), library).unwrap_or(true) {
                    on_change();
                }
            }
            Err(RecvTimeoutError::Disconnected) => return,
        }
    }
}

/// Starts the tracker thread. Send every launch to the returned sender; `on_change` runs after a
/// session opens or closes. The thread ends when every sender is dropped.
pub fn spawn(
    library: Arc<Library>,
    on_change: impl Fn() + Send + 'static,
) -> std::io::Result<Sender<Launched>> {
    let (tx, rx) = mpsc::channel();
    thread::Builder::new()
        .name("play-sessions".into())
        .spawn(move || run(&rx, &library, &on_change))?;
    Ok(tx)
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;
    use crate::game::FoundGame;
    use crate::platform::Platform;

    const DIR: &str = r"C:\Fixture\Games\Fixture Quest";
    const T0: i64 = 1_700_000_000;

    fn setup() -> (Library, i64, Tracker) {
        let lib = Library::open_in_memory().unwrap();
        let game = FoundGame {
            platform: Platform::Steam,
            platform_id: "1000001".to_owned(),
            title: "Fixture Quest".to_owned(),
            install_dir: PathBuf::from(DIR),
            exe: None,
            launch_args: None,
            work_dir: None,
            size_bytes: None,
        };
        lib.apply_scan(Platform::Steam, &[game]).unwrap();
        let id = lib.games().unwrap()[0].id;
        let mut tracker = Tracker::default();
        tracker.add(Launched {
            game_id: id,
            install_dir: DIR.to_owned(),
        });
        (lib, id, tracker)
    }

    fn running() -> Vec<String> {
        vec![r"c:\fixture\games\fixture quest\bin\quest.exe".to_owned()]
    }

    fn total(lib: &Library, id: i64) -> i64 {
        lib.game(id).unwrap().unwrap().play_minutes_total
    }

    #[test]
    fn folder_prefix_normalises_case_and_slashes() {
        assert_eq!(
            [folder_prefix(r"C:\Games\X/"), folder_prefix("")],
            [Some(r"c:\games\x\".to_owned()), None]
        );
    }

    #[test]
    fn a_running_game_opens_extends_and_closes_its_session() {
        let (lib, id, mut tracker) = setup();

        let opened = tracker.poll(&running(), T0, &lib).unwrap();
        let extended = tracker.poll(&running(), T0 + 600, &lib).unwrap();
        let closed = tracker.poll(&[], T0 + 615, &lib).unwrap();

        assert_eq!((opened, extended, closed), (true, false, true));
        assert_eq!(total(&lib, id), 10);
        assert!(tracker.tracked.is_empty());
    }

    #[test]
    fn a_process_in_a_sibling_folder_is_not_the_game() {
        let (lib, id, mut tracker) = setup();
        let sibling = vec![r"c:\fixture\games\fixture quest 2\quest.exe".to_owned()];

        let changed = tracker.poll(&sibling, T0, &lib).unwrap();

        assert!(!changed);
        assert_eq!(total(&lib, id), 0);
    }

    #[test]
    fn a_game_that_never_appears_is_dropped_after_the_grace_polls() {
        let (lib, _, mut tracker) = setup();

        for n in 0..GRACE_POLLS {
            assert!(!tracker.tracked.is_empty());
            tracker.poll(&[], T0 + i64::from(n) * 15, &lib).unwrap();
        }

        assert!(tracker.tracked.is_empty());
    }

    #[test]
    fn launching_a_tracked_game_again_tracks_it_once() {
        let (_, id, mut tracker) = setup();

        tracker.add(Launched {
            game_id: id,
            install_dir: DIR.to_owned(),
        });

        assert_eq!(tracker.tracked.len(), 1);
    }
}
