//! Requirements against hardware. RAM, video memory, disk, Windows and DirectX are compared as
//! numbers; GPU and CPU models are only shown side by side.

use super::parse::parse_text;
use super::{
    Overall, PartCheck, PartStatus, Requirements, RequirementsText, RunCheck, TierCheck, Verdict,
};
use crate::hardware::{Hardware, format_mb};

/// Dedicated video memory under this is an integrated chip, which borrows system memory the
/// probe does not count, so a video-memory requirement cannot fairly fail it.
const INTEGRATED_VRAM_MB: u64 = 1024;
/// Drivers report a little under the card's nominal size (a 4 GB card reads 4046 MB).
const VRAM_TOLERANCE_PERCENT: u64 = 95;

/// Checks `text` against `hardware`; `NeedsInfo` when it holds no figure to check.
pub fn evaluate(hardware: Hardware, installed: bool, text: &RequirementsText) -> RunCheck {
    let (minimum, recommended) = parse_text(text);
    let tiers: Vec<TierCheck> = [("minimum", minimum), ("recommended", recommended)]
        .into_iter()
        .filter_map(|(tier, req)| {
            let parts = checks(&req?, &hardware, installed);
            Some(TierCheck {
                tier,
                verdict: verdict_of(&parts),
                parts,
            })
        })
        .collect();
    if tiers.is_empty() {
        return RunCheck::NeedsInfo;
    }
    let overall = overall_of(&tiers);
    RunCheck::Ready {
        hardware,
        tiers,
        overall,
    }
}

fn verdict_of(parts: &[PartCheck]) -> Verdict {
    if parts.iter().any(|p| p.status == PartStatus::Fail) {
        Verdict::Below
    } else if parts.iter().any(|p| p.status == PartStatus::Pass) {
        Verdict::Meets
    } else {
        Verdict::Unknown
    }
}

fn overall_of(tiers: &[TierCheck]) -> Overall {
    let of = |name: &str| tiers.iter().find(|t| t.tier == name).map(|t| t.verdict);
    match (of("minimum"), of("recommended")) {
        (Some(Verdict::Below), _) => Overall::BelowMinimum,
        (_, Some(Verdict::Meets)) => Overall::MeetsRecommended,
        (Some(Verdict::Meets), _) => Overall::MeetsMinimum,
        _ => Overall::Unknown,
    }
}

fn part(part: &'static str, need: String, have: String, status: PartStatus) -> PartCheck {
    PartCheck {
        part,
        need,
        have,
        status,
    }
}

/// `have >= need` on a size in MB, `Unknown` when this PC's figure could not be read.
fn size_part(
    name: &'static str,
    need: u64,
    have: Option<u64>,
    ok: impl Fn(u64, u64) -> bool,
) -> PartCheck {
    match have {
        Some(h) => {
            let status = if ok(h, need) {
                PartStatus::Pass
            } else {
                PartStatus::Fail
            };
            part(name, format_mb(need), format_mb(h), status)
        }
        None => part(
            name,
            format_mb(need),
            "Not detected".to_owned(),
            PartStatus::Unknown,
        ),
    }
}

fn model_part(name: &'static str, need: &str, have: Option<&String>) -> PartCheck {
    let have = have.cloned().unwrap_or_else(|| "Not detected".to_owned());
    part(name, need.to_owned(), have, PartStatus::Compare)
}

fn checks(req: &Requirements, hw: &Hardware, installed: bool) -> Vec<PartCheck> {
    let mut parts = Vec::new();
    if let Some(need) = req.ram_mb {
        parts.push(size_part("Memory", need, hw.ram_mb, |h, n| h >= n));
    }
    if let Some(need) = req.vram_mb {
        let mut check = size_part("Video memory", need, hw.vram_mb, |h, n| {
            h * 100 >= n * VRAM_TOLERANCE_PERCENT
        });
        if check.status == PartStatus::Fail && hw.vram_mb.is_some_and(|v| v < INTEGRATED_VRAM_MB) {
            check.status = PartStatus::Unknown;
            check
                .have
                .push_str(" dedicated (shared memory not counted)");
        }
        parts.push(check);
    }
    if let Some(need) = req.storage_mb {
        parts.push(if installed {
            part(
                "Storage",
                format_mb(need),
                "Already installed".to_owned(),
                PartStatus::Pass,
            )
        } else {
            size_part("Storage", need, hw.free_disk_mb, |h, n| h >= n)
        });
    }
    if let Some(text) = &req.os_text {
        parts.push(match (req.os_build, hw.windows_build) {
            (Some(need), Some(have)) => part(
                "Windows",
                text.clone(),
                hw.windows_label.clone().unwrap_or_default(),
                if have >= need {
                    PartStatus::Pass
                } else {
                    PartStatus::Fail
                },
            ),
            _ => part(
                "Windows",
                text.clone(),
                hw.windows_label
                    .clone()
                    .unwrap_or_else(|| "Not detected".to_owned()),
                PartStatus::Unknown,
            ),
        });
    }
    if let Some(v) = req.directx {
        // The DirectX level of the card is not probed, so this is never judged.
        parts.push(part(
            "DirectX",
            format!("DirectX {v}"),
            "Not checked".to_owned(),
            PartStatus::Unknown,
        ));
    }
    if let Some(need) = &req.gpu {
        parts.push(model_part("Graphics card", need, hw.gpu_name.as_ref()));
    }
    if let Some(need) = &req.cpu {
        parts.push(model_part("Processor", need, hw.cpu_name.as_ref()));
    }
    parts
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pc() -> Hardware {
        Hardware {
            cpu_name: Some("AMD Ryzen 5 5600".to_owned()),
            logical_cores: 12,
            ram_mb: Some(16384),
            gpu_name: Some("NVIDIA GeForce RTX 3060".to_owned()),
            vram_mb: Some(12288),
            free_disk_mb: Some(200_000),
            windows_build: Some(22631),
            windows_label: Some("Windows 11 23H2 (build 22631)".to_owned()),
        }
    }

    fn text(min: &str, rec: &str) -> RequirementsText {
        RequirementsText {
            minimum: (!min.is_empty()).then(|| min.to_owned()),
            recommended: (!rec.is_empty()).then(|| rec.to_owned()),
        }
    }

    fn ready(check: RunCheck) -> (Vec<TierCheck>, Overall) {
        match check {
            RunCheck::Ready { tiers, overall, .. } => (tiers, overall),
            RunCheck::NeedsInfo => panic!("expected a result"),
        }
    }

    fn status_of(tier: &TierCheck, name: &str) -> PartStatus {
        tier.parts
            .iter()
            .find(|p| p.part == name)
            .map(|p| p.status)
            .expect("part present")
    }

    #[test]
    fn no_figures_needs_info() {
        assert_eq!(evaluate(pc(), true, &text("", "")), RunCheck::NeedsInfo);
        assert_eq!(
            evaluate(pc(), true, &text("nothing here", "")),
            RunCheck::NeedsInfo
        );
    }

    #[test]
    fn meets_both_tiers() {
        let (tiers, overall) = ready(evaluate(
            pc(),
            false,
            &text(
                "Memory: 8 GB RAM\nStorage: 50 GB",
                "Memory: 16 GB RAM\nStorage: 50 GB",
            ),
        ));
        assert_eq!(overall, Overall::MeetsRecommended);
        assert!(tiers.iter().all(|t| t.verdict == Verdict::Meets));
    }

    #[test]
    fn meets_minimum_only() {
        let (_, overall) = ready(evaluate(
            pc(),
            false,
            &text("Memory: 8 GB", "Memory: 32 GB"),
        ));
        assert_eq!(overall, Overall::MeetsMinimum);
    }

    #[test]
    fn any_failed_number_is_below_minimum() {
        let (tiers, overall) = ready(evaluate(
            pc(),
            false,
            &text("Memory: 8 GB\nStorage: 500 GB", "Memory: 16 GB"),
        ));
        assert_eq!(overall, Overall::BelowMinimum);
        assert_eq!(tiers[0].verdict, Verdict::Below);
        assert_eq!(status_of(&tiers[0], "Storage"), PartStatus::Fail);
        assert_eq!(status_of(&tiers[0], "Memory"), PartStatus::Pass);
    }

    #[test]
    fn installed_game_does_not_fail_on_disk() {
        let (tiers, _) = ready(evaluate(pc(), true, &text("Storage: 500 GB", "")));
        assert_eq!(status_of(&tiers[0], "Storage"), PartStatus::Pass);
    }

    #[test]
    fn models_are_compared_never_judged() {
        let (tiers, overall) = ready(evaluate(
            pc(),
            true,
            &text(
                "Graphics: GeForce GTX 4090\nProcessor: Intel Core i9-14900K",
                "",
            ),
        ));
        assert_eq!(status_of(&tiers[0], "Graphics card"), PartStatus::Compare);
        assert_eq!(status_of(&tiers[0], "Processor"), PartStatus::Compare);
        assert_eq!(tiers[0].verdict, Verdict::Unknown);
        assert_eq!(overall, Overall::Unknown);
    }

    #[test]
    fn old_windows_fails() {
        let mut hw = pc();
        hw.windows_build = Some(19045);
        let (tiers, _) = ready(evaluate(hw, true, &text("OS: Windows 11", "")));
        assert_eq!(status_of(&tiers[0], "Windows"), PartStatus::Fail);
    }

    #[test]
    fn unreadable_part_is_unknown_not_fail() {
        let mut hw = pc();
        hw.ram_mb = None;
        let (tiers, overall) = ready(evaluate(hw, true, &text("Memory: 8 GB", "")));
        assert_eq!(status_of(&tiers[0], "Memory"), PartStatus::Unknown);
        assert_eq!(overall, Overall::Unknown);
    }

    #[test]
    fn video_memory_allows_driver_rounding() {
        let mut hw = pc();
        hw.vram_mb = Some(4046);
        let (tiers, _) = ready(evaluate(hw, true, &text("Video Memory: 4 GB", "")));
        assert_eq!(status_of(&tiers[0], "Video memory"), PartStatus::Pass);
    }

    #[test]
    fn integrated_graphics_is_not_failed_on_video_memory() {
        let mut hw = pc();
        hw.vram_mb = Some(128);
        let (tiers, _) = ready(evaluate(hw, true, &text("Video Memory: 2 GB", "")));
        assert_eq!(status_of(&tiers[0], "Video memory"), PartStatus::Unknown);
    }

    #[test]
    fn real_small_card_fails_video_memory() {
        let mut hw = pc();
        hw.vram_mb = Some(2048);
        let (tiers, _) = ready(evaluate(hw, true, &text("Video Memory: 4 GB", "")));
        assert_eq!(status_of(&tiers[0], "Video memory"), PartStatus::Fail);
    }

    #[test]
    fn directx_is_never_judged() {
        let (tiers, _) = ready(evaluate(pc(), true, &text("DirectX: Version 12", "")));
        assert_eq!(status_of(&tiers[0], "DirectX"), PartStatus::Unknown);
    }

    #[test]
    fn minimum_unknown_recommended_met_reads_as_recommended() {
        let (_, overall) = ready(evaluate(
            pc(),
            true,
            &text("Graphics: GTX 970", "Memory: 8 GB"),
        ));
        assert_eq!(overall, Overall::MeetsRecommended);
    }
}
