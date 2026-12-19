//! Steam's own playtime from each account's `userdata\<account>\config\localconfig.vdf`:
//! `UserLocalConfigStore > Software > Valve > Steam > apps > <appid> > Playtime`, in minutes.
//! Missing or unreadable files are skipped: this figure is a bonus, never a store error.
use std::collections::HashMap;
use std::fs;
use std::path::Path;

use crate::providers::steam;
use crate::vdf::{self, Vdf};

const APPS_PATH: [&str; 5] = ["UserLocalConfigStore", "Software", "Valve", "Steam", "apps"];

/// (appid, minutes) for every app with playtime above zero in one `localconfig.vdf`.
fn parse(text: &str) -> Vec<(String, i64)> {
    let Ok(doc) = vdf::parse(text) else {
        return Vec::new();
    };
    let Some(apps) = APPS_PATH.iter().try_fold(&doc, |node, key| node.get(key)) else {
        return Vec::new();
    };
    apps.entries()
        .iter()
        .filter(|(id, _)| !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit()))
        .filter_map(|(id, app)| {
            let minutes: i64 = app
                .get("Playtime")
                .and_then(Vdf::as_str)?
                .trim()
                .parse()
                .ok()?;
            (minutes > 0).then(|| (id.clone(), minutes))
        })
        .collect()
}

/// Every account under `userdata`, keeping the largest figure per appid.
fn read_userdata(userdata: &Path) -> Vec<(String, i64)> {
    let mut best: HashMap<String, i64> = HashMap::new();
    for account in fs::read_dir(userdata).into_iter().flatten().flatten() {
        let file = account.path().join("config").join("localconfig.vdf");
        let Ok(text) = fs::read_to_string(file) else {
            continue;
        };
        for (id, minutes) in parse(&text) {
            let slot = best.entry(id).or_default();
            *slot = (*slot).max(minutes);
        }
    }
    best.into_iter().collect()
}

/// Steam's playtime on this PC as (appid, minutes); empty when Steam or its files are not there.
pub fn read_local() -> Vec<(String, i64)> {
    match steam::steam_root() {
        Ok(Some(root)) => read_userdata(&root.join("userdata")),
        _ => Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const CONFIG: &str = r#""UserLocalConfigStore"
{
	"Software"
	{
		"Valve"
		{
			"Steam"
			{
				"apps"
				{
					"1000001"
					{
						"LastPlayed"		"1700000000"
						"Playtime"		"125"
					}
					"1000002"
					{
						"LastPlayed"		"1700000000"
					}
					"1000003"
					{
						"Playtime"		"0"
					}
					"not-an-id"
					{
						"Playtime"		"5"
					}
				}
			}
		}
	}
}
"#;

    #[test]
    fn playtime_is_read_per_app_and_zero_or_missing_is_skipped() {
        assert_eq!(parse(CONFIG), vec![("1000001".to_owned(), 125)]);
    }

    #[test]
    fn a_file_without_apps_gives_nothing() {
        assert!(parse("\"UserLocalConfigStore\"\n{\n}\n").is_empty());
    }

    #[test]
    fn malformed_file_gives_nothing() {
        assert!(parse("\"UserLocalConfigStore\" {").is_empty());
    }

    #[test]
    fn two_accounts_keep_the_larger_figure() {
        let dir = tempfile::tempdir().unwrap();
        for (account, minutes) in [("100", "125"), ("200", "300")] {
            let config = dir.path().join(account).join("config");
            fs::create_dir_all(&config).unwrap();
            let text = CONFIG.replace("\"125\"", &format!("\"{minutes}\""));
            fs::write(config.join("localconfig.vdf"), text).unwrap();
        }
        fs::create_dir_all(dir.path().join("300")).unwrap();

        assert_eq!(read_userdata(dir.path()), vec![("1000001".to_owned(), 300)]);
    }

    #[test]
    fn missing_userdata_gives_nothing() {
        let dir = tempfile::tempdir().unwrap();

        assert!(read_userdata(&dir.path().join("absent")).is_empty());
    }
}
