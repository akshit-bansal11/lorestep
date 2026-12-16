-- list_items by owner (DB-22): the KEEP subquery in src/services/sync/push.ts filters on
-- (user_id, ext_source, ext_id), and account erase deletes by user_id. Both seq-scanned before.
-- Mirrored by `list_items_user_ext_idx` in src/lib/db/schema.ts. Plain CREATE INDEX: the runner
-- wraps each file in a transaction. Re-runnable (DB-D06).
CREATE INDEX IF NOT EXISTS list_items_user_ext_idx ON list_items (user_id, ext_source, ext_id);
