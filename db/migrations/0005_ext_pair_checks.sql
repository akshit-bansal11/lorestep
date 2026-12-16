-- ext_source and ext_id are set together, and ext_id is capped at ENTRY_LIMITS.extId (64), on
-- entries and list_items (DB-23/DB-24). The app already writes them as a pair; NOT VALID skips
-- the scan of existing rows, which cannot be shown clean from here, while new writes are checked.
-- Mirrored in src/lib/db/schema.ts. Re-runnable (DB-D06): each constraint is dropped first.
ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_ext_pair;
ALTER TABLE entries ADD CONSTRAINT entries_ext_pair
  CHECK ((ext_source IS NULL) = (ext_id IS NULL)) NOT VALID;
ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_ext_id_length;
ALTER TABLE entries ADD CONSTRAINT entries_ext_id_length
  CHECK (char_length(ext_id) <= 64) NOT VALID;
ALTER TABLE list_items DROP CONSTRAINT IF EXISTS list_items_ext_pair;
ALTER TABLE list_items ADD CONSTRAINT list_items_ext_pair
  CHECK ((ext_source IS NULL) = (ext_id IS NULL)) NOT VALID;
ALTER TABLE list_items DROP CONSTRAINT IF EXISTS list_items_ext_id_length;
ALTER TABLE list_items ADD CONSTRAINT list_items_ext_id_length
  CHECK (char_length(ext_id) <= 64) NOT VALID;
