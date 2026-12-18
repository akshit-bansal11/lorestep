//! The info and price caches, and the run check's requirements read from the info cache.
use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;
use serde::de::DeserializeOwned;

use super::{Library, lock};
use crate::error::CoreError;
use crate::info::{Cached, GameInfo, GamePrice, key};
use crate::platform::Platform;
use crate::requirements::{RequirementsSource, RequirementsText};

/// A game's store key and its cached JSON, if any. `{table}` and `{column}` are fixed names.
fn cached_sql(table: &str, column: &str) -> String {
    format!(
        "SELECT g.id, g.platform, g.platform_id, c.{column}, c.fetched_at FROM games g
         LEFT JOIN {table} c ON c.platform = g.platform AND c.platform_id = g.platform_id
         WHERE g.id = ?1"
    )
}

/// One game's cache row; `None` for an unknown game or platform. A stored value that no longer
/// reads counts as never fetched.
fn read_cached<T: DeserializeOwned>(
    conn: &Connection,
    sql: &str,
    id: i64,
) -> Result<Option<Cached<T>>, CoreError> {
    let row = conn
        .query_row(sql, [id], |r| {
            Ok((
                r.get::<_, i64>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, Option<String>>(3)?,
                r.get::<_, Option<i64>>(4)?,
            ))
        })
        .optional()?;
    let Some((game_id, platform, platform_id, json, fetched_at)) = row else {
        return Ok(None);
    };
    let Some(platform) = Platform::parse(&platform) else {
        return Ok(None);
    };
    let (value, fetched_at) = match json.map(|j| serde_json::from_str::<T>(&j)) {
        Some(Ok(v)) => (Some(v), fetched_at),
        Some(Err(_)) => (None, None),
        None => (None, fetched_at),
    };
    Ok(Some(Cached {
        game_id,
        key: key(platform, &platform_id),
        value,
        fetched_at,
    }))
}

/// Stores fetched values by key (`platform:platform_id`), replacing what was there.
fn store<T: Serialize>(
    conn: &mut Connection,
    table: &str,
    column: &str,
    items: &[(String, Option<T>)],
    now: i64,
) -> Result<(), CoreError> {
    let tx = conn.transaction()?;
    {
        let mut put = tx.prepare(&format!(
            "INSERT INTO {table} (platform, platform_id, {column}, fetched_at) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT (platform, platform_id) DO UPDATE SET
                 {column} = excluded.{column}, fetched_at = excluded.fetched_at"
        ))?;
        for (k, value) in items {
            let Some((platform, platform_id)) = k.split_once(':') else {
                continue;
            };
            let json = value.as_ref().and_then(|v| serde_json::to_string(v).ok());
            put.execute(params![platform, platform_id, json, now])?;
        }
    }
    tx.commit()?;
    Ok(())
}

impl Library {
    /// A game's cached info; `None` for an unknown game.
    pub fn cached_info(&self, id: i64) -> Result<Option<Cached<GameInfo>>, CoreError> {
        read_cached(&lock(&self.conn), &cached_sql("info_cache", "info"), id)
    }

    /// The cached prices of the games in `ids` that exist.
    pub fn cached_prices(&self, ids: &[i64]) -> Result<Vec<Cached<GamePrice>>, CoreError> {
        let conn = lock(&self.conn);
        let sql = cached_sql("price_cache", "price");
        let mut out = Vec::with_capacity(ids.len());
        for &id in ids {
            out.extend(read_cached(&conn, &sql, id)?);
        }
        Ok(out)
    }

    /// Stores fetched info by key, as of `now` (epoch ms).
    pub fn store_info(
        &self,
        items: &[(String, Option<GameInfo>)],
        now: i64,
    ) -> Result<(), CoreError> {
        store(&mut lock(&self.conn), "info_cache", "info", items, now)
    }

    /// Stores fetched prices by key, as of `now` (epoch ms).
    pub fn store_prices(
        &self,
        items: &[(String, Option<GamePrice>)],
        now: i64,
    ) -> Result<(), CoreError> {
        store(&mut lock(&self.conn), "price_cache", "price", items, now)
    }
}

/// The run check reads requirements from the info cache, however old: they rarely change.
impl RequirementsSource for Library {
    fn requirements(&self, game_id: i64) -> Option<RequirementsText> {
        let req = self.cached_info(game_id).ok()??.value?.requirements?;
        let text = RequirementsText {
            minimum: req.minimum.filter(|t| !t.trim().is_empty()),
            recommended: req.recommended.filter(|t| !t.trim().is_empty()),
        };
        (text != RequirementsText::default()).then_some(text)
    }
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use super::*;
    use crate::game::FoundGame;
    use crate::info::{INFO_TTL_MS, InfoRequirements};

    fn lib_with_game() -> (Library, i64) {
        let lib = Library::open_in_memory().unwrap();
        let game = FoundGame {
            platform: Platform::Steam,
            platform_id: "620".to_owned(),
            title: "Fixture Portal".to_owned(),
            install_dir: PathBuf::from(r"D:\Fixture\Portal"),
            exe: None,
            launch_args: None,
            work_dir: None,
            size_bytes: None,
        };
        lib.apply_scan(Platform::Steam, &[game]).unwrap();
        let id = lib.games().unwrap()[0].id;
        (lib, id)
    }

    fn info_with(minimum: Option<&str>) -> GameInfo {
        GameInfo {
            summary: Some("A fixture.".to_owned()),
            requirements: Some(InfoRequirements {
                minimum: minimum.map(str::to_owned),
                recommended: None,
            }),
            ..GameInfo::default()
        }
    }

    #[test]
    fn an_unasked_game_needs_a_fetch_and_has_no_requirements() {
        let (lib, id) = lib_with_game();

        let cached = lib.cached_info(id).unwrap().unwrap();

        assert_eq!(cached.key, "steam:620");
        assert!(cached.needs_fetch(0, INFO_TTL_MS));
        assert_eq!(lib.requirements(id), None);
        assert_eq!(lib.cached_info(id + 1).unwrap(), None);
    }

    #[test]
    fn stored_info_reads_back_and_feeds_the_run_check() {
        let (lib, id) = lib_with_game();

        lib.store_info(
            &[("steam:620".to_owned(), Some(info_with(Some("8 GB RAM"))))],
            1_000,
        )
        .unwrap();

        let cached = lib.cached_info(id).unwrap().unwrap();
        assert_eq!(cached.fetched_at, Some(1_000));
        assert!(!cached.needs_fetch(1_001, INFO_TTL_MS));
        assert_eq!(
            lib.requirements(id).unwrap().minimum.as_deref(),
            Some("8 GB RAM")
        );
    }

    #[test]
    fn an_empty_answer_is_cached_and_blank_requirements_are_none() {
        let (lib, id) = lib_with_game();
        lib.store_info(&[("steam:620".to_owned(), None)], 5)
            .unwrap();
        let empty = lib.cached_info(id).unwrap().unwrap();

        lib.store_info(&[("steam:620".to_owned(), Some(info_with(Some("  "))))], 6)
            .unwrap();

        assert_eq!((empty.value, empty.fetched_at), (None, Some(5)));
        assert_eq!(lib.requirements(id), None);
    }

    #[test]
    fn prices_read_back_for_known_games_only() {
        let (lib, id) = lib_with_game();
        let price = GamePrice {
            currency: "USD".to_owned(),
            current: Some(9.99),
            regular: Some(19.99),
            historic_low: None,
            release_price: None,
            url: Some("https://example.test/buy".to_owned()),
            updated_at: None,
        };

        lib.store_prices(&[("steam:620".to_owned(), Some(price.clone()))], 7)
            .unwrap();

        let cached = lib.cached_prices(&[id, id + 1]).unwrap();
        assert_eq!(cached.len(), 1);
        assert_eq!(cached[0].value, Some(price));
    }
}
