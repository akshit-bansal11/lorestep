-- Reverts 0004. KEEP and account erase fall back to scanning list_items.
DROP INDEX IF EXISTS list_items_user_ext_idx;
