-- Library schema, version 1 (PRAGMA user_version).
-- One-way: the first schema has nothing to revert to (DB-09).
-- Column classification (DB-14): install_dir, exe, work_dir and custom_cover are personal data
-- (a path can contain the Windows user name; stored locally, never sent anywhere).
-- Every other column is neither personal data nor a credential. Nothing here is a secret:
-- API keys live in Windows Credential Manager (spec section 7).
CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY,
    platform TEXT NOT NULL,
    platform_id TEXT NOT NULL,
    title TEXT NOT NULL,
    title_override TEXT,
    install_dir TEXT,
    exe TEXT,
    launch_args TEXT,
    work_dir TEXT,
    size_bytes INTEGER,
    custom_cover TEXT,
    user_rating INTEGER CHECK (user_rating IS NULL OR user_rating BETWEEN 1 AND 10),
    favorite INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0,
    steam_playtime_s INTEGER,
    igdb_id INTEGER,
    UNIQUE (platform, platform_id)
);
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
) WITHOUT ROWID;
