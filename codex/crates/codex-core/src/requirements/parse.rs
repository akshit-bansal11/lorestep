//! Requirement text to figures. Messy input is the norm, so every field is optional and a line
//! that makes no sense is skipped.

use super::{Requirements, RequirementsText};

const MB_PER_GB: f64 = 1024.0;

enum Field {
    Ram,
    Vram,
    Storage,
    Os,
    DirectX,
    Gpu,
    Cpu,
}

/// Labels that start a new line when a whole tier arrives as one run of text.
const LABELS: [&str; 13] = [
    "operating system",
    "video memory",
    "os",
    "processor",
    "cpu",
    "memory",
    "graphics",
    "video card",
    "storage",
    "hard drive",
    "directx",
    "additional notes",
    "sound card",
];

pub fn parse(text: &str) -> Requirements {
    let plain = split_blob(&strip_html(text));
    let mut req = Requirements::default();
    for line in plain.lines() {
        let line = line.trim_matches(|c: char| c.is_whitespace() || "-*•·".contains(c));
        if let Some((label, value)) = line.split_once(':') {
            apply(&mut req, &label.to_ascii_lowercase(), value.trim());
        }
        if req.directx.is_none() {
            req.directx = directx_in(line);
        }
    }
    req
}

pub fn parse_text(text: &RequirementsText) -> (Option<Requirements>, Option<Requirements>) {
    let tier = |t: &Option<String>| t.as_deref().map(parse).filter(|r| !r.is_empty());
    (tier(&text.minimum), tier(&text.recommended))
}

fn field_for(label: &str) -> Option<Field> {
    let first = label.split_whitespace().next().unwrap_or("");
    if label.contains("directx") || label.contains("direct x") {
        Some(Field::DirectX)
    } else if label.contains("video memory") || label.contains("vram") {
        Some(Field::Vram)
    } else if label.contains("graphics") || label.contains("video") || label.contains("gpu") {
        Some(Field::Gpu)
    } else if first == "os" || label.contains("operating system") {
        Some(Field::Os)
    } else if label.contains("processor") || first == "cpu" {
        Some(Field::Cpu)
    } else if label.contains("memory") || first == "ram" {
        Some(Field::Ram)
    } else if [
        "storage",
        "hard drive",
        "hard disk",
        "disk",
        "available space",
    ]
    .iter()
    .any(|k| label.contains(k))
    {
        Some(Field::Storage)
    } else {
        None
    }
}

fn apply(req: &mut Requirements, label: &str, value: &str) {
    if label.len() > 30 || value.is_empty() {
        return;
    }
    let Some(field) = field_for(label) else {
        return;
    };
    match field {
        Field::Ram => req.ram_mb = req.ram_mb.or_else(|| sizes(value).first().map(|s| s.mb)),
        Field::Vram => req.vram_mb = req.vram_mb.or_else(|| sizes(value).first().map(|s| s.mb)),
        Field::Storage => {
            req.storage_mb = req
                .storage_mb
                .or_else(|| sizes(value).first().map(|s| s.mb));
        }
        Field::Os => {
            if req.os_text.is_none() {
                req.os_text = Some(value.to_owned());
                req.os_build = windows_build(value);
            }
        }
        Field::DirectX => req.directx = req.directx.or_else(|| first_int(value)),
        Field::Gpu => {
            if req.gpu.is_none() {
                req.gpu = Some(value.to_owned());
            }
            req.vram_mb = req.vram_mb.or_else(|| stated_vram(value));
        }
        Field::Cpu => {
            if req.cpu.is_none() {
                req.cpu = Some(value.to_owned());
            }
        }
    }
}

/// Tags to line breaks or nothing, common entities decoded, trademark signs dropped.
fn strip_html(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(open) = rest.find('<') {
        out.push_str(&rest[..open]);
        let after = &rest[open + 1..];
        let is_tag = after
            .chars()
            .next()
            .is_some_and(|c| c.is_ascii_alphabetic() || c == '/' || c == '!');
        match after.find('>').filter(|_| is_tag) {
            Some(close) => {
                let name = after[..close]
                    .trim_start_matches('/')
                    .split(|c: char| !c.is_ascii_alphanumeric())
                    .next()
                    .unwrap_or("")
                    .to_ascii_lowercase();
                if ["br", "li", "p", "ul", "ol", "div", "tr"].contains(&name.as_str()) {
                    out.push('\n');
                }
                rest = &after[close + 1..];
            }
            None => {
                out.push('<');
                rest = after;
            }
        }
    }
    out.push_str(rest);
    [
        ("&nbsp;", " "),
        ("&amp;", "&"),
        ("&lt;", "<"),
        ("&gt;", ">"),
        ("&quot;", "\""),
        ("&#39;", "'"),
        ("&apos;", "'"),
        ("&reg;", ""),
        ("&trade;", ""),
        ("&#174;", ""),
        ("&#8482;", ""),
    ]
    .iter()
    .fold(out, |acc, (from, to)| acc.replace(from, to))
    .replace(['®', '™'], "")
    .replace('\u{a0}', " ")
}

/// A tier pasted as one line ("OS: Windows 10 Memory: 8 GB RAM") gets a break before each label.
/// Only when the text has no line break at all. A label inside a longer one ("Memory" in "Video
/// Memory:") is not a cut.
fn split_blob(text: &str) -> String {
    if text.trim().contains('\n') {
        return text.to_owned();
    }
    let lower = text.to_ascii_lowercase();
    let found: Vec<(usize, usize)> = LABELS
        .iter()
        .flat_map(|label| {
            let needle = format!("{label}:");
            lower
                .match_indices(&needle)
                .map(|(i, _)| (i, i + needle.len()))
                .collect::<Vec<_>>()
        })
        .collect();
    let mut cuts: Vec<usize> = found
        .iter()
        .map(|&(i, _)| i)
        .filter(|&i| {
            i > 0
                && lower[..i]
                    .chars()
                    .next_back()
                    .is_some_and(|c| !c.is_alphanumeric())
                && !found.iter().any(|&(s, e)| s < i && i < e)
        })
        .collect();
    cuts.sort_unstable();
    cuts.dedup();
    let mut out = String::with_capacity(text.len() + cuts.len());
    let mut last = 0;
    for cut in cuts {
        out.push_str(&text[last..cut]);
        out.push('\n');
        last = cut;
    }
    out.push_str(&text[last..]);
    out
}

struct Size {
    mb: u64,
    start: usize,
    end: usize,
}

/// Every "8 GB", "8GB", "512 MB", "1.5 gigabytes" in `text`, with where it sits.
fn sizes(text: &str) -> Vec<Size> {
    let lower = text.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    let mut found = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        if !bytes[i].is_ascii_digit() || (i > 0 && (bytes[i - 1] == b'.' || bytes[i - 1] == b',')) {
            i += 1;
            continue;
        }
        let start = i;
        while i < bytes.len() && (bytes[i].is_ascii_digit() || bytes[i] == b'.') {
            i += 1;
        }
        let number = lower[start..i].trim_end_matches('.').parse::<f64>().ok();
        let mut j = i;
        while j < bytes.len() && bytes[j] == b' ' {
            j += 1;
        }
        let word_end = lower[j..]
            .find(|c: char| !c.is_ascii_alphabetic())
            .map_or(lower.len(), |n| j + n);
        let factor = match &lower[j..word_end] {
            "mb" | "mib" | "megabyte" | "megabytes" => Some(1.0),
            "gb" | "gib" | "gigabyte" | "gigabytes" => Some(MB_PER_GB),
            "tb" | "tib" | "terabyte" | "terabytes" => Some(MB_PER_GB * MB_PER_GB),
            _ => None,
        };
        if let (Some(n), Some(f)) = (number, factor) {
            found.push(Size {
                mb: (n * f).round() as u64,
                start,
                end: word_end,
            });
            i = word_end;
        }
    }
    found
}

/// A size is video memory only when the text says so beside it ("4 GB VRAM", "2GB video memory").
fn stated_vram(text: &str) -> Option<u64> {
    let lower = text.to_ascii_lowercase();
    sizes(text).into_iter().find_map(|s| {
        let after = &lower[s.end..lower.len().min(s.end + 24)];
        let before = &lower[s.start.saturating_sub(12)..s.start];
        let says = |t: &str| {
            ["vram", "video memory", "video ram", "dedicated"]
                .iter()
                .any(|k| t.contains(k))
        };
        (says(after) || says(before)).then_some(s.mb)
    })
}

/// The lowest Windows version named, as a build number.
fn windows_build(text: &str) -> Option<u32> {
    let lower = text.to_ascii_lowercase();
    lower
        .match_indices("windows")
        .filter_map(|(i, w)| {
            let rest = lower[i + w.len()..].trim_start();
            let token: String = rest
                .chars()
                .take_while(|c| c.is_ascii_alphanumeric() || *c == '.')
                .collect();
            match token.trim_end_matches('.') {
                "11" => Some(22000),
                "10" => Some(10240),
                "8.1" => Some(9600),
                "8" => Some(9200),
                "7" => Some(7601),
                "vista" => Some(6000),
                "xp" => Some(2600),
                _ => None,
            }
        })
        .min()
}

fn first_int(text: &str) -> Option<u8> {
    let digits: String = text
        .chars()
        .skip_while(|c| !c.is_ascii_digit())
        .take_while(char::is_ascii_digit)
        .collect();
    digits.parse().ok().filter(|v| (9..=12).contains(v))
}

/// "DirectX 11", "DirectX® Version 12 compatible": the number just after the word.
fn directx_in(text: &str) -> Option<u8> {
    let lower = text.to_ascii_lowercase();
    let at = lower
        .find("directx")
        .map(|i| i + 7)
        .or_else(|| lower.find("direct x").map(|i| i + 8))?;
    let window: String = lower[at..].chars().take(14).collect();
    first_int(&window)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn steam_html_list() {
        let html = "Minimum:<br><ul class=\"bb_ul\"><li><strong>OS *:</strong> Windows 10 64-bit<br></li>\
            <li><strong>Processor:</strong> Intel Core i5-4460 / AMD FX-6300<br></li>\
            <li><strong>Memory:</strong> 8 GB RAM<br></li>\
            <li><strong>Graphics:</strong> NVIDIA GeForce GTX 970 / AMD Radeon R9 290<br></li>\
            <li><strong>DirectX:</strong> Version 11<br></li>\
            <li><strong>Storage:</strong> 50 GB available space</li></ul>";
        let r = parse(html);
        assert_eq!(r.ram_mb, Some(8192));
        assert_eq!(r.storage_mb, Some(51200));
        assert_eq!(r.os_build, Some(10240));
        assert_eq!(r.os_text.as_deref(), Some("Windows 10 64-bit"));
        assert_eq!(r.directx, Some(11));
        assert_eq!(
            r.gpu.as_deref(),
            Some("NVIDIA GeForce GTX 970 / AMD Radeon R9 290")
        );
        assert_eq!(r.cpu.as_deref(), Some("Intel Core i5-4460 / AMD FX-6300"));
        assert_eq!(r.vram_mb, None);
    }

    #[test]
    fn plain_lines_with_compact_units() {
        let r = parse("Memory: 8GB RAM\nStorage: 500MB available space");
        assert_eq!(r.ram_mb, Some(8192));
        assert_eq!(r.storage_mb, Some(500));
    }

    #[test]
    fn gb_megabytes_and_fractions() {
        let r = parse("RAM: 16 GB RAM\nHard Drive: 1.5 GB free\nVideo Memory: 2048 MB");
        assert_eq!(r.ram_mb, Some(16384));
        assert_eq!(r.storage_mb, Some(1536));
        assert_eq!(r.vram_mb, Some(2048));
    }

    #[test]
    fn one_line_video_memory_is_not_system_memory() {
        let r = parse("OS: Windows 10 Video Memory: 4 GB Memory: 8 GB RAM");
        assert_eq!(r.vram_mb, Some(4096));
        assert_eq!(r.ram_mb, Some(8192));
    }

    #[test]
    fn vram_stated_inside_graphics_line() {
        let r = parse("Graphics: NVIDIA GTX 1060 with 6 GB VRAM");
        assert_eq!(r.vram_mb, Some(6144));
        assert_eq!(r.gpu.as_deref(), Some("NVIDIA GTX 1060 with 6 GB VRAM"));
    }

    #[test]
    fn card_memory_in_brackets_is_not_vram() {
        assert_eq!(parse("Graphics: GeForce GTX 1050 Ti (4 GB)").vram_mb, None);
    }

    #[test]
    fn missing_fields_stay_none() {
        let r = parse("OS: Windows 10");
        assert_eq!(r.ram_mb, None);
        assert_eq!(r.storage_mb, None);
        assert_eq!(r.directx, None);
        assert_eq!(r.gpu, None);
        assert_eq!(r.cpu, None);
        assert_eq!(r.os_build, Some(10240));
    }

    #[test]
    fn garbage_gives_empty() {
        assert!(parse("").is_empty());
        assert!(parse("Requires a 64-bit processor and operating system").is_empty());
        assert!(parse("<br><br>").is_empty());
    }

    #[test]
    fn unit_less_number_is_not_a_size() {
        assert_eq!(parse("Memory: 8").ram_mb, None);
    }

    #[test]
    fn lowest_listed_windows_wins() {
        assert_eq!(parse("OS: Windows 7 SP1 / 8.1 / 10").os_build, Some(7601));
        assert_eq!(parse("OS: Windows 8.1 64-bit").os_build, Some(9600));
        assert_eq!(parse("OS: Windows 11").os_build, Some(22000));
        assert_eq!(parse("OS: Windows® 10 (64-bit)").os_build, Some(10240));
    }

    #[test]
    fn directx_from_a_notes_line() {
        let r = parse("Additional Notes: Requires DirectX 12 compatible card");
        assert_eq!(r.directx, Some(12));
    }

    #[test]
    fn entities_and_trademarks_are_decoded() {
        let r = parse("<li>Processor:&nbsp;Intel&reg; Core&trade; i7 &amp; up</li>");
        assert_eq!(r.cpu.as_deref(), Some("Intel Core i7 & up"));
    }

    #[test]
    fn single_line_blob_is_split_on_labels() {
        let r = parse("OS: Windows 10 Processor: Intel Core i5 Memory: 8 GB RAM Storage: 20 GB");
        assert_eq!(r.os_build, Some(10240));
        assert_eq!(r.cpu.as_deref(), Some("Intel Core i5"));
        assert_eq!(r.ram_mb, Some(8192));
        assert_eq!(r.storage_mb, Some(20480));
    }

    #[test]
    fn bullets_and_odd_case_labels() {
        let r = parse("* MEMORY: 4 GB\n- Operating System: Windows 7\n• Disk space: 2 GB");
        assert_eq!(r.ram_mb, Some(4096));
        assert_eq!(r.os_build, Some(7601));
        assert_eq!(r.storage_mb, Some(2048));
    }

    #[test]
    fn parse_text_drops_empty_tiers() {
        let text = RequirementsText {
            minimum: Some("Memory: 4 GB".to_owned()),
            recommended: Some("nothing useful".to_owned()),
        };
        let (min, rec) = parse_text(&text);
        assert_eq!(min.and_then(|r| r.ram_mb), Some(4096));
        assert_eq!(rec, None);
    }
}
