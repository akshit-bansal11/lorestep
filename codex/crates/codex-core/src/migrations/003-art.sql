-- Library schema, version 3: store art URLs. Additive: two nullable columns, no existing data changes.
-- One-way (DB-09): an older Codex refuses schema 3 (DbTooNew); to revert by hand:
-- ALTER TABLE games DROP COLUMN cover_url; ALTER TABLE games DROP COLUMN hero_url; PRAGMA user_version = 2;
-- Column classification (DB-14): cover_url and hero_url are public store image URLs; neither personal data nor a credential.
ALTER TABLE games ADD COLUMN cover_url TEXT;
ALTER TABLE games ADD COLUMN hero_url TEXT;
