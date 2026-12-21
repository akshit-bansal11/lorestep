-- Progress total. entries.progress_total is the title's episode count (series, anime) or chapter
-- count (manga), learned from the metadata lookup, so the library can show "3/12". NULL = unknown.
-- Nothing in sync reads or writes it. Additive and nullable, so the running code is unaffected; the
-- new code selects it, so apply this BEFORE deploying it. Mirrored in src/lib/db/schema.ts.
-- Re-runnable (DB-D06): the constraint is dropped first.
ALTER TABLE entries ADD COLUMN IF NOT EXISTS progress_total integer;
ALTER TABLE entries DROP CONSTRAINT IF EXISTS entries_progress_total_check;
ALTER TABLE entries ADD CONSTRAINT entries_progress_total_check
  CHECK (progress_total BETWEEN 1 AND 100000);
