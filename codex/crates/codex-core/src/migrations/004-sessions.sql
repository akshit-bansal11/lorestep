-- Library schema, version 4: play sessions. Additive: one new table, no existing data changes.
-- One-way (DB-09): an older Codex refuses schema 4 (DbTooNew); to revert by hand:
-- DROP TABLE sessions; PRAGMA user_version = 3;  (this loses every recorded session)
-- Column classification (DB-14): started_at and ended_at are personal data (when the user played;
-- stored locally, never sent anywhere); game_id is neither personal data nor a credential.
-- ended_at is the last time the game was seen running, so a crash loses at most one 15 s poll.
CREATE TABLE sessions (
    id INTEGER PRIMARY KEY,
    game_id INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    started_at INTEGER NOT NULL,
    ended_at INTEGER NOT NULL,
    CHECK (ended_at >= started_at)
);
CREATE INDEX sessions_by_game ON sessions (game_id, started_at);
