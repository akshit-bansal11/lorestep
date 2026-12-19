//! What this PC is made of, read once per session. Every part is optional: a read that fails
//! leaves `None`, never a guess.

mod probe;

use serde::Serialize;

pub use probe::{free_disk_mb, probe};

const MB_PER_GB: u64 = 1024;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Hardware {
    pub cpu_name: Option<String>,
    pub logical_cores: u32,
    /// Installed memory rounded up to a whole GB (Windows reports a little less than installed).
    pub ram_mb: Option<u64>,
    pub gpu_name: Option<String>,
    /// Dedicated video memory of the adapter with the most; shared system memory is not counted.
    pub vram_mb: Option<u64>,
    /// Free space on the game's drive; filled per game, not cached.
    pub free_disk_mb: Option<u64>,
    pub windows_build: Option<u32>,
    pub windows_label: Option<String>,
}

/// `16384` becomes "16 GB", `1536` "1.5 GB", `512` "512 MB".
pub fn format_mb(mb: u64) -> String {
    if mb < MB_PER_GB {
        return format!("{mb} MB");
    }
    let tenths = (mb * 10 + MB_PER_GB / 2) / MB_PER_GB;
    if tenths.is_multiple_of(10) {
        format!("{} GB", tenths / 10)
    } else {
        format!("{}.{} GB", tenths / 10, tenths % 10)
    }
}

/// Windows 11 keeps the NT 10.0 version number; the build number tells them apart.
pub fn windows_label(build: u32, display_version: Option<&str>) -> String {
    let name = if build >= 22000 {
        "Windows 11"
    } else {
        "Windows 10"
    };
    match display_version {
        Some(v) if !v.is_empty() => format!("{name} {v} (build {build})"),
        _ => format!("{name} (build {build})"),
    }
}

pub(crate) fn round_up_gb(mb: u64) -> u64 {
    mb.div_ceil(MB_PER_GB) * MB_PER_GB
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_mb_as_gb_when_large() {
        assert_eq!(format_mb(16384), "16 GB");
        assert_eq!(format_mb(1536), "1.5 GB");
        assert_eq!(format_mb(512), "512 MB");
        assert_eq!(format_mb(1024), "1 GB");
    }

    #[test]
    fn labels_windows_by_build() {
        assert_eq!(
            windows_label(22631, Some("23H2")),
            "Windows 11 23H2 (build 22631)"
        );
        assert_eq!(
            windows_label(19045, Some("22H2")),
            "Windows 10 22H2 (build 19045)"
        );
        assert_eq!(windows_label(19045, None), "Windows 10 (build 19045)");
    }

    #[test]
    fn rounds_reported_memory_up_to_installed_size() {
        assert_eq!(round_up_gb(15_700), 16_384);
        assert_eq!(round_up_gb(16_384), 16_384);
        assert_eq!(round_up_gb(7_600), 8_192);
    }
}
