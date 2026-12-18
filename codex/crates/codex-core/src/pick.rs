//! The native Open dialog, so the page needs no dialog plugin and never handles a path it did not get from here.
use std::ffi::c_void;
use std::os::windows::ffi::OsStringExt;
use std::path::PathBuf;

use windows::Win32::Foundation::{ERROR_CANCELLED, HWND};
use windows::Win32::System::Com::{CLSCTX_INPROC_SERVER, CoCreateInstance, CoTaskMemFree};
use windows::Win32::UI::Shell::Common::COMDLG_FILTERSPEC;
use windows::Win32::UI::Shell::{
    FOS_FILEMUSTEXIST, FOS_FORCEFILESYSTEM, FOS_NOCHANGEDIR, FOS_PATHMUSTEXIST, FileOpenDialog,
    IFileOpenDialog, SIGDN_FILESYSPATH,
};
use windows::core::{HRESULT, w};

use crate::error::CoreError;
use crate::launch::ComGuard;

/// The HRESULT `Show` returns when the user closes the picker: ERROR_CANCELLED in the Win32 facility.
const CANCELLED: HRESULT = HRESULT::from_components(1, 7, ERROR_CANCELLED.0);

/// What the dialog offers in its type list.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PickKind {
    Game,
    Image,
}

fn filter(kind: PickKind) -> COMDLG_FILTERSPEC {
    match kind {
        PickKind::Game => COMDLG_FILTERSPEC {
            pszName: w!("Games and launchers"),
            pszSpec: w!("*.exe;*.msi;*.lnk;*.bat;*.url"),
        },
        PickKind::Image => COMDLG_FILTERSPEC {
            pszName: w!("Images (PNG, JPG, WebP)"),
            pszSpec: w!("*.png;*.jpg;*.jpeg;*.webp"),
        },
    }
}

fn show(owner: Option<isize>, kind: PickKind) -> windows::core::Result<Option<PathBuf>> {
    let _com = ComGuard::new()?;
    let types = [filter(kind)];
    // SAFETY: COM is initialised on this thread by `_com`. The filter strings are static, the
    // owner handle is the app window's (or none), and the PWSTR from `GetDisplayName` is read
    // once and freed with `CoTaskMemFree`, as the Shell documents.
    unsafe {
        let dialog: IFileOpenDialog =
            CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)?;
        let options = dialog.GetOptions()?;
        dialog.SetOptions(
            options | FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST | FOS_PATHMUSTEXIST | FOS_NOCHANGEDIR,
        )?;
        dialog.SetFileTypes(&types)?;
        if let Err(e) = dialog.Show(owner.map(|h| HWND(h as *mut c_void))) {
            return if e.code() == CANCELLED {
                Ok(None)
            } else {
                Err(e)
            };
        }
        let name = dialog.GetResult()?.GetDisplayName(SIGDN_FILESYSPATH)?;
        let path = PathBuf::from(std::ffi::OsString::from_wide(name.as_wide()));
        CoTaskMemFree(Some(name.0 as *const c_void));
        Ok(Some(path))
    }
}

/// Opens the Open dialog over the window `owner` (a raw `HWND`) and returns the chosen file,
/// or `None` when the user cancels. Blocks until the dialog closes: call it inside `spawn_blocking`.
pub fn pick_file(owner: Option<isize>, kind: PickKind) -> Result<Option<PathBuf>, CoreError> {
    show(owner, kind).map_err(CoreError::Dialog)
}
