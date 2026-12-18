-- Library schema, file 005 (version 4 here until the parallel 004 merges): the user's own cover. Additive: one nullable column.
-- One-way (DB-09): an older Codex refuses this schema (DbTooNew); to revert by hand:
-- ALTER TABLE games DROP COLUMN custom_cover_path; PRAGMA user_version = 3;
-- Column classification (DB-14): custom_cover_path is personal data (the path contains the Windows user name;
-- stored locally, never sent anywhere). It is a file inside %LOCALAPPDATA%\Lorestep Codex\covers, never the user's original.
ALTER TABLE games ADD COLUMN custom_cover_path TEXT;
