-- Library schema, version 2: folders. Additive: no existing table or column changes.
-- One-way (DB-09): an older Codex refuses schema 2 (DbTooNew); to revert by hand:
-- DROP TABLE folder_games; DROP TABLE folders; PRAGMA user_version = 1;  (this loses every folder)
-- Column classification (DB-14): folders.name is personal data (user-written text, can name a person
-- or a place); every other column is neither personal data nor a credential.
CREATE TABLE folders (
    id INTEGER PRIMARY KEY,
    parent_id INTEGER REFERENCES folders (id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 64),
    position REAL NOT NULL,
    CHECK (parent_id IS NULL OR parent_id <> id)
);
-- Sibling names are unique, also at top level (NULL parent) and ignoring ASCII case (DB-23).
CREATE UNIQUE INDEX folders_sibling_name ON folders (IFNULL(parent_id, 0), name COLLATE NOCASE);
CREATE INDEX folders_parent ON folders (parent_id);
CREATE TABLE folder_games (
    folder_id INTEGER NOT NULL REFERENCES folders (id) ON DELETE CASCADE,
    game_id INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    position REAL NOT NULL DEFAULT 0, -- reserved for manual order; written as 0 in M2
    PRIMARY KEY (folder_id, game_id)
) WITHOUT ROWID;
CREATE INDEX folder_games_game ON folder_games (game_id);
