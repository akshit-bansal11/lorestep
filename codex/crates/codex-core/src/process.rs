//! The full image path of every running process this user may query.
use windows::Win32::Foundation::{CloseHandle, HANDLE};
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::Threading::{
    OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION, QueryFullProcessImageNameW,
};
use windows::core::PWSTR;

/// Closes the handle when dropped.
struct Handle(HANDLE);

impl Drop for Handle {
    fn drop(&mut self) {
        // SAFETY: the handle came from a successful Win32 call and is closed exactly once, here.
        // Nothing useful can be done if closing fails inside drop.
        let _ = unsafe { CloseHandle(self.0) };
    }
}

fn pids() -> Vec<u32> {
    // SAFETY: plain call with no pointers; the handle is closed by `Handle`.
    let Ok(snapshot) = (unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) }) else {
        return Vec::new();
    };
    let snapshot = Handle(snapshot);
    let mut entry = PROCESSENTRY32W {
        dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
        ..Default::default()
    };
    let mut pids = Vec::new();
    // SAFETY: `entry` is initialised with dwSize set and outlives every call; the snapshot is open.
    let mut more = unsafe { Process32FirstW(snapshot.0, &mut entry) }.is_ok();
    while more {
        pids.push(entry.th32ProcessID);
        // SAFETY: as above.
        more = unsafe { Process32NextW(snapshot.0, &mut entry) }.is_ok();
    }
    pids
}

/// `None` for processes this user may not query (system, protected) and paths over 1,024 characters.
fn image_path(pid: u32) -> Option<String> {
    // SAFETY: plain call with no pointers; the handle is closed by `Handle`.
    let process =
        Handle(unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) }.ok()?);
    let mut buf = [0u16; 1024];
    let mut len = buf.len() as u32;
    // SAFETY: `buf` holds `len` u16s and outlives the call, which writes at most `len` and updates it.
    unsafe {
        QueryFullProcessImageNameW(
            process.0,
            PROCESS_NAME_WIN32,
            PWSTR(buf.as_mut_ptr()),
            &mut len,
        )
    }
    .ok()?;
    Some(String::from_utf16_lossy(buf.get(..len as usize)?))
}

/// Lowercased full paths of the running processes this user may query; one snapshot, no waiting.
pub fn running_images() -> Vec<String> {
    pids()
        .into_iter()
        .filter(|&pid| pid != 0)
        .filter_map(image_path)
        .map(|path| path.to_lowercase())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_test_process_itself_is_listed() {
        let me = std::env::current_exe().unwrap();
        let me = me.to_string_lossy().to_lowercase();

        assert!(running_images().contains(&me));
    }
}
