-- Reverts 0006. Fails if a game link row exists: delete those first (the old checks refuse them).
ALTER TABLE entries DROP COLUMN IF EXISTS play_minutes_at;
ALTER TABLE entries DROP COLUMN IF EXISTS rating_at;
ALTER TABLE entry_links DROP CONSTRAINT IF EXISTS entry_links_platform_id_check;
ALTER TABLE entry_links ADD CONSTRAINT entry_links_platform_id_check
  CHECK (char_length(platform_id) <= 128 AND platform_id ~ '^[A-Za-z0-9_-]+$');
ALTER TABLE entry_links DROP CONSTRAINT IF EXISTS entry_links_platform_check;
ALTER TABLE entry_links ADD CONSTRAINT entry_links_platform_check
  CHECK (platform IN ('netflix', 'primevideo', 'hotstar', 'zee5', 'hbomax', 'crunchyroll'));
