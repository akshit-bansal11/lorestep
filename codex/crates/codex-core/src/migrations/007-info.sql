-- Library schema, version 7: Lorestep's game info and prices, cached per store game.
-- Additive: two new tables, no existing data changes.
-- One-way (DB-09): an older Codex refuses schema 7 (DbTooNew); to revert by hand:
-- DROP TABLE info_cache; DROP TABLE price_cache; PRAGMA user_version = 6;
-- Column classification (DB-14): public catalogue data (descriptions, requirements, store prices);
-- neither personal data nor a credential.
-- `info` and `price` hold the item as Codex read it, as JSON; NULL means Lorestep had nothing for
-- the game when it was asked at `fetched_at` (epoch ms), so it is not asked again until the TTL.
CREATE TABLE info_cache (
    platform TEXT NOT NULL,
    platform_id TEXT NOT NULL,
    info TEXT,
    fetched_at INTEGER NOT NULL,
    PRIMARY KEY (platform, platform_id)
) WITHOUT ROWID;

CREATE TABLE price_cache (
    platform TEXT NOT NULL,
    platform_id TEXT NOT NULL,
    price TEXT,
    fetched_at INTEGER NOT NULL,
    PRIMARY KEY (platform, platform_id)
) WITHOUT ROWID;
