-- Library schema, version 6: sync with Lorestep.
-- One-way (DB-09): an older Codex refuses schema 6 (DbTooNew); to revert by hand:
-- DROP TRIGGER sync_game_added; DROP TRIGGER sync_rating; DROP TRIGGER sync_hidden;
-- DROP TRIGGER sync_installed; DROP TRIGGER sync_steam_playtime; DROP TRIGGER sync_session_added;
-- DROP TRIGGER sync_session_extended; DROP TRIGGER sync_custom_title; DROP TRIGGER sync_custom_removed;
-- DROP TABLE sync_removals; DROP TABLE sync_changes; DROP TABLE sync_state;
-- ALTER TABLE games DROP COLUMN status; ALTER TABLE games DROP COLUMN rating_at;
-- ALTER TABLE games DROP COLUMN status_at; PRAGMA user_version = 5;
-- Column classification (DB-14): games.status and sync_changes are the user's own library data,
-- sent only to their own Lorestep account. sync_state.cursor is an opaque position, not a
-- credential; no token is ever stored here (the refresh token lives in Credential Manager).

-- The Lorestep status (canonical ids, src/constants/log/statuses.ts); set only by a pull.
ALTER TABLE games ADD COLUMN status TEXT
    CHECK (status IS NULL OR status IN ('planned', 'in_progress', 'completed', 'on_hold', 'dropped'));

-- Per-field LWW clocks (epoch ms): when the rating or status last changed, here or on Lorestep.
-- A play session or install never moves them. Ratings set before sync count as set now.
ALTER TABLE games ADD COLUMN rating_at INTEGER;
ALTER TABLE games ADD COLUMN status_at INTEGER;
UPDATE games SET rating_at = CAST(unixepoch('subsec') * 1000 AS INTEGER)
WHERE user_rating IS NOT NULL;

-- One row per game with local changes not yet accepted by Lorestep. `fields` is a bit set:
-- 1 rating, 2 hidden, 4 playtime, 8 installed, 16 title. `updated_at` is epoch ms of the latest change, the
-- mark's LWW clock; it only ever grows, so a change made during a push is never cleared by it.
CREATE TABLE sync_changes (
    game_id INTEGER PRIMARY KEY REFERENCES games (id) ON DELETE CASCADE,
    fields INTEGER NOT NULL CHECK (fields > 0),
    updated_at INTEGER NOT NULL
);

-- The one sync row. `applying` is 1 only inside the transaction that writes pulled values, so
-- those writes are not recorded as local changes and pushed back.
CREATE TABLE sync_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    cursor TEXT,
    last_push_at INTEGER,
    last_pull_at INTEGER,
    last_error TEXT,
    applying INTEGER NOT NULL DEFAULT 0
);
INSERT INTO sync_state (id) VALUES (1);

-- Every game known before sync existed goes up once, with all its fields.
INSERT INTO sync_changes (game_id, fields, updated_at)
SELECT id, 15, CAST(unixepoch('subsec') * 1000 AS INTEGER) FROM games;

CREATE TRIGGER sync_game_added AFTER INSERT ON games
WHEN (SELECT applying FROM sync_state) = 0
BEGIN
    INSERT INTO sync_changes (game_id, fields, updated_at)
    VALUES (NEW.id, 8, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (game_id) DO UPDATE SET fields = fields | excluded.fields,
        updated_at = MAX(excluded.updated_at, updated_at + 1);
END;

CREATE TRIGGER sync_rating AFTER UPDATE OF user_rating ON games
WHEN NEW.user_rating IS NOT OLD.user_rating AND (SELECT applying FROM sync_state) = 0
BEGIN
    UPDATE games SET rating_at = MAX(CAST(unixepoch('subsec') * 1000 AS INTEGER),
        COALESCE(OLD.rating_at, 0) + 1) WHERE id = NEW.id;
    INSERT INTO sync_changes (game_id, fields, updated_at)
    VALUES (NEW.id, 1, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (game_id) DO UPDATE SET fields = fields | excluded.fields,
        updated_at = MAX(excluded.updated_at, updated_at + 1);
END;

CREATE TRIGGER sync_hidden AFTER UPDATE OF hidden ON games
WHEN NEW.hidden IS NOT OLD.hidden AND (SELECT applying FROM sync_state) = 0
BEGIN
    INSERT INTO sync_changes (game_id, fields, updated_at)
    VALUES (NEW.id, 2, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (game_id) DO UPDATE SET fields = fields | excluded.fields,
        updated_at = MAX(excluded.updated_at, updated_at + 1);
END;

CREATE TRIGGER sync_installed AFTER UPDATE OF install_dir ON games
WHEN (NEW.install_dir IS NULL) IS NOT (OLD.install_dir IS NULL)
    AND (SELECT applying FROM sync_state) = 0
BEGIN
    INSERT INTO sync_changes (game_id, fields, updated_at)
    VALUES (NEW.id, 8, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (game_id) DO UPDATE SET fields = fields | excluded.fields,
        updated_at = MAX(excluded.updated_at, updated_at + 1);
END;

CREATE TRIGGER sync_steam_playtime AFTER UPDATE OF steam_playtime_s ON games
WHEN NEW.steam_playtime_s IS NOT OLD.steam_playtime_s AND (SELECT applying FROM sync_state) = 0
BEGIN
    INSERT INTO sync_changes (game_id, fields, updated_at)
    VALUES (NEW.id, 4, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (game_id) DO UPDATE SET fields = fields | excluded.fields,
        updated_at = MAX(excluded.updated_at, updated_at + 1);
END;

CREATE TRIGGER sync_session_added AFTER INSERT ON sessions
BEGIN
    INSERT INTO sync_changes (game_id, fields, updated_at)
    VALUES (NEW.game_id, 4, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (game_id) DO UPDATE SET fields = fields | excluded.fields,
        updated_at = MAX(excluded.updated_at, updated_at + 1);
END;

CREATE TRIGGER sync_session_extended AFTER UPDATE OF ended_at ON sessions
WHEN NEW.ended_at IS NOT OLD.ended_at
BEGIN
    INSERT INTO sync_changes (game_id, fields, updated_at)
    VALUES (NEW.game_id, 4, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (game_id) DO UPDATE SET fields = fields | excluded.fields,
        updated_at = MAX(excluded.updated_at, updated_at + 1);
END;

-- A hand-made game's title edit goes up (16 = title); its exe, arguments and cover stay local.
CREATE TRIGGER sync_custom_title AFTER UPDATE OF title ON games
WHEN NEW.platform = 'custom' AND NEW.title IS NOT OLD.title
    AND (SELECT applying FROM sync_state) = 0
BEGIN
    INSERT INTO sync_changes (game_id, fields, updated_at)
    VALUES (NEW.id, 16, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (game_id) DO UPDATE SET fields = fields | excluded.fields,
        updated_at = MAX(excluded.updated_at, updated_at + 1);
END;

-- A removed hand-made game, until Lorestep hears it is no longer installed. Store games are
-- never removed (an uninstall keeps the row), so only `custom` rows land here.
CREATE TABLE sync_removals (
    platform_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    removed_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TRIGGER sync_custom_removed AFTER DELETE ON games
WHEN OLD.platform = 'custom'
BEGIN
    INSERT INTO sync_removals (platform_id, title, removed_at)
    VALUES (OLD.platform_id, OLD.title, CAST(unixepoch('subsec') * 1000 AS INTEGER))
    ON CONFLICT (platform_id) DO UPDATE SET title = excluded.title,
        removed_at = MAX(excluded.removed_at, removed_at + 1);
END;
