//! Launching games through the shell. Never waits on the launched program.

use std::ffi::OsStr;
use std::os::windows::ffi::OsStrExt;
use std::path::Path;

use windows::Win32::Foundation::RPC_E_CHANGED_MODE;
use windows::Win32::System::Com::{
    COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE, CoInitializeEx, CoUninitialize,
};
use windows::Win32::UI::Shell::{
    SEE_MASK_ASYNCOK, SEE_MASK_FLAG_NO_UI, SHELLEXECUTEINFOW, ShellExecuteExW,
};
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
use windows::core::PCWSTR;

#[derive(Debug, thiserror::Error)]
pub enum LaunchError {
    #[error("could not start {target}: {source}")]
    Failed {
        target: String,
        source: windows::core::Error,
    },
    #[error("could not start COM: {0}")]
    Com(windows::core::Error),
}

/// Initialises COM on the current thread and uninitialises on drop (only if this guard succeeded).
pub(crate) struct ComGuard {
    inited: bool,
}

impl ComGuard {
    /// Initialise COM (STA). A thread already in another mode is accepted without uninit.
    pub(crate) fn new() -> Result<Self, windows::core::Error> {
        // SAFETY: plain FFI call with no pointers; paired with CoUninitialize in Drop only on success.
        let hr = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) };
        if hr.is_ok() {
            Ok(Self { inited: true })
        } else if hr == RPC_E_CHANGED_MODE {
            Ok(Self { inited: false })
        } else {
            Err(hr.into())
        }
    }
}

impl Drop for ComGuard {
    fn drop(&mut self) {
        if self.inited {
            // SAFETY: balances the successful CoInitializeEx; the guard lives on one thread's stack.
            unsafe { CoUninitialize() };
        }
    }
}

/// `s` as a NUL-terminated UTF-16 string for a Win32 call.
pub(crate) fn wide(s: impl AsRef<OsStr>) -> Vec<u16> {
    s.as_ref().encode_wide().chain(Some(0)).collect()
}

/// Call inside `spawn_blocking`: the COM apartment lives on that thread for this call only.
fn shell_execute(file: &str, params: Option<&str>, dir: Option<&Path>) -> Result<(), LaunchError> {
    let _com = ComGuard::new().map_err(LaunchError::Com)?;
    let verb = wide("open");
    let file_w = wide(file);
    let params_w = params.map(wide);
    let dir_w = dir.map(wide);
    let mut info = SHELLEXECUTEINFOW {
        cbSize: std::mem::size_of::<SHELLEXECUTEINFOW>() as u32,
        fMask: SEE_MASK_FLAG_NO_UI | SEE_MASK_ASYNCOK,
        lpVerb: PCWSTR(verb.as_ptr()),
        lpFile: PCWSTR(file_w.as_ptr()),
        lpParameters: params_w
            .as_ref()
            .map_or(PCWSTR::null(), |p| PCWSTR(p.as_ptr())),
        lpDirectory: dir_w
            .as_ref()
            .map_or(PCWSTR::null(), |d| PCWSTR(d.as_ptr())),
        nShow: SW_SHOWNORMAL.0,
        ..Default::default()
    };
    // SAFETY: `info` is fully initialised with cbSize set; every wide string is NUL-terminated and
    // outlives the call. No process handle is requested, so nothing needs closing.
    let result = unsafe { ShellExecuteExW(&mut info) };
    result.map_err(|source| LaunchError::Failed {
        target: file.to_string(),
        source,
    })
}

/// Opens a store URI such as `steam://rungameid/1000001` through the shell.
pub fn open_uri(uri: &str) -> Result<(), LaunchError> {
    shell_execute(uri, None, None)
}

/// Starts `exe` with optional arguments and working folder. Returns when the shell has taken over;
/// never waits for the game.
pub fn open_exe(
    exe: &Path,
    args: Option<&str>,
    work_dir: Option<&Path>,
) -> Result<(), LaunchError> {
    shell_execute(&exe.to_string_lossy(), args, work_dir)
}
