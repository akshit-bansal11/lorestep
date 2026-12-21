//! The Windows calls behind `Hardware`. Read once and cached for the session.

use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use std::sync::OnceLock;

use windows::Win32::Graphics::Dxgi::{
    CreateDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE, IDXGIFactory1,
};
use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
use windows::core::PCWSTR;

use super::{Hardware, round_up_gb, windows_label};
use crate::registry::{Hive, read_string};

const BYTES_PER_MB: u64 = 1024 * 1024;
const CPU_KEY: &str = r"HARDWARE\DESCRIPTION\System\CentralProcessor\0";
const NT_KEY: &str = r"SOFTWARE\Microsoft\Windows NT\CurrentVersion";

static CACHE: OnceLock<Hardware> = OnceLock::new();

/// This PC, read on first call. `free_disk_mb` is always `None` here; see `free_disk_mb`.
pub fn probe() -> &'static Hardware {
    CACHE.get_or_init(read)
}

fn read() -> Hardware {
    let gpu = best_gpu();
    let build = read_string(Hive::LocalMachine, NT_KEY, "CurrentBuildNumber")
        .ok()
        .flatten()
        .and_then(|b| b.trim().parse::<u32>().ok());
    let display_version = read_string(Hive::LocalMachine, NT_KEY, "DisplayVersion")
        .ok()
        .flatten();
    Hardware {
        cpu_name: read_string(Hive::LocalMachine, CPU_KEY, "ProcessorNameString")
            .ok()
            .flatten()
            .map(|n| n.split_whitespace().collect::<Vec<_>>().join(" ")),
        logical_cores: std::thread::available_parallelism()
            .map_or(0, |n| u32::try_from(n.get()).unwrap_or(u32::MAX)),
        ram_mb: total_ram_mb().map(round_up_gb),
        gpu_name: gpu.as_ref().map(|g| g.0.clone()),
        vram_mb: gpu.map(|g| g.1),
        free_disk_mb: None,
        windows_build: build,
        windows_label: build.map(|b| windows_label(b, display_version.as_deref())),
    }
}

fn total_ram_mb() -> Option<u64> {
    let mut status = MEMORYSTATUSEX {
        dwLength: u32::try_from(size_of::<MEMORYSTATUSEX>()).ok()?,
        ..Default::default()
    };
    // SAFETY: `status` is a valid MEMORYSTATUSEX with `dwLength` set, as the call requires.
    unsafe { GlobalMemoryStatusEx(&mut status) }.ok()?;
    Some(status.ullTotalPhys / BYTES_PER_MB)
}

/// The hardware adapter with the most dedicated video memory (name, MB); software adapters
/// such as "Microsoft Basic Render Driver" are skipped.
fn best_gpu() -> Option<(String, u64)> {
    // SAFETY: plain COM factory creation; the interface is released when dropped.
    let factory: IDXGIFactory1 = unsafe { CreateDXGIFactory1() }.ok()?;
    let mut best: Option<(String, u64)> = None;
    let mut index = 0;
    // SAFETY: `factory` is a live IDXGIFactory1.
    while let Ok(adapter) = unsafe { factory.EnumAdapters1(index) } {
        index += 1;
        // SAFETY: `adapter` is a live IDXGIAdapter1.
        let Ok(desc) = (unsafe { adapter.GetDesc1() }) else {
            continue;
        };
        if desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 != 0 {
            continue;
        }
        let vram = u64::try_from(desc.DedicatedVideoMemory).unwrap_or(0) / BYTES_PER_MB;
        if best.as_ref().is_none_or(|b| vram > b.1) {
            let len = desc.Description.iter().position(|&c| c == 0).unwrap_or(0);
            best = Some((String::from_utf16_lossy(&desc.Description[..len]), vram));
        }
    }
    best
}

/// Free space, in MB, on the drive holding `path`.
pub fn free_disk_mb(path: &Path) -> Option<u64> {
    let root = path.ancestors().last()?;
    let wide: Vec<u16> = root.as_os_str().encode_wide().chain([0]).collect();
    let mut free = 0u64;
    // SAFETY: `wide` is NUL-terminated and outlives the call; `free` is a valid out pointer.
    unsafe { GetDiskFreeSpaceExW(PCWSTR(wide.as_ptr()), Some(&mut free), None, None) }.ok()?;
    Some(free / BYTES_PER_MB)
}
