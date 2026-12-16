-- Reverts 0005.
ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_ext_pair;
ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_ext_id_length;
ALTER TABLE list_items DROP CONSTRAINT IF EXISTS list_items_ext_pair;
ALTER TABLE list_items DROP CONSTRAINT IF EXISTS list_items_ext_id_length;
