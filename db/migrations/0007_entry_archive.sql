-- Archive. entries.archived_at hides an entry from the library list without deleting it: NULL is
-- live, a timestamp is archived (the library's "Archived" filter). Nothing else reads it, so sync
-- (pull, push) and the extension and Codex ignore it. Additive and nullable, so the running code is
-- unaffected; the new code selects it, so apply this BEFORE deploying it.
-- Mirrored in src/lib/db/schema.ts. Re-runnable (DB-D06).
ALTER TABLE entries ADD COLUMN IF NOT EXISTS archived_at timestamptz;
