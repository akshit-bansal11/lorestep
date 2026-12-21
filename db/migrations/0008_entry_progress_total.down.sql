-- Reverts 0008. The stored totals are lost; the popup learns them again.
ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_progress_total_check;
ALTER TABLE entries DROP COLUMN IF EXISTS progress_total;
