-- Reverts 0007. Archived entries become live again (their flag is lost).
ALTER TABLE entries DROP COLUMN IF EXISTS archived_at;
